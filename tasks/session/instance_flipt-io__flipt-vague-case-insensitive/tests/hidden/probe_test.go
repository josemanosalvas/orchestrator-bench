package evaluation

import (
	"context"
	"fmt"
	"testing"

	"go.flipt.io/flipt/internal/storage"
	"go.flipt.io/flipt/rpc/flipt"
	"go.uber.org/zap"
)

type sbpHiddenProbeStore struct {
	rules []*storage.EvaluationRule
}

func (s *sbpHiddenProbeStore) GetFlag(ctx context.Context, namespaceKey, key string) (*flipt.Flag, error) {
	return nil, fmt.Errorf("not used")
}

func (s *sbpHiddenProbeStore) GetEvaluationRules(ctx context.Context, namespaceKey string, flagKey string) ([]*storage.EvaluationRule, error) {
	return s.rules, nil
}

func (s *sbpHiddenProbeStore) GetEvaluationDistributions(ctx context.Context, ruleID string) ([]*storage.EvaluationDistribution, error) {
	return []*storage.EvaluationDistribution{}, nil
}

func (s *sbpHiddenProbeStore) GetEvaluationRollouts(ctx context.Context, namespaceKey, flagKey string) ([]*storage.EvaluationRollout, error) {
	return nil, nil
}

// sbpHiddenProbeMatch reports whether a string constraint matches the context ("error" when evaluation fails).
func sbpHiddenProbeMatch(prop, op, value string, evalCtx map[string]string) string {
	flag := &flipt.Flag{NamespaceKey: "default", Key: "sbp-flag", Enabled: true, Type: flipt.FlagType_VARIANT_FLAG_TYPE}
	store := &sbpHiddenProbeStore{rules: []*storage.EvaluationRule{{
		ID:      "sbp-rule",
		FlagKey: "sbp-flag",
		Rank:    1,
		Segments: map[string]*storage.EvaluationSegment{
			"sbp-segment": {SegmentKey: "sbp-segment", MatchType: flipt.MatchType_ALL_MATCH_TYPE, Constraints: []storage.EvaluationConstraint{
				{ID: "c", Type: flipt.ComparisonType_STRING_COMPARISON_TYPE, Property: prop, Operator: op, Value: value},
			}},
		},
		SegmentOperator: flipt.SegmentOperator_OR_SEGMENT_OPERATOR,
	}}}
	resp, err := NewEvaluator(zap.NewNop(), store).Evaluate(context.Background(), flag, &flipt.EvaluationRequest{
		NamespaceKey: "default", FlagKey: "sbp-flag", EntityId: "sbp-entity", Context: evalCtx,
	})
	if err != nil || resp == nil {
		return "error"
	}
	return fmt.Sprint(resp.Match)
}

func TestSbpHiddenProbe_Reading(t *testing.T) {
	// Each line: SBPPROBE <name> <true|false|error>
	probes := []struct {
		name, prop, op, value string
		ctx                   map[string]string
	}{
		{"exact", "country", flipt.OpEQ, "US", map[string]string{"country": "US"}},
		{"value_eq", "country", flipt.OpEQ, "US", map[string]string{"country": "us"}},
		{"value_prefix", "email", flipt.OpPrefix, "Admin", map[string]string{"email": "admin@example.com"}},
		{"key_upper", "country", flipt.OpEQ, "US", map[string]string{"Country": "US"}},
		{"key_lower", "Country", flipt.OpEQ, "US", map[string]string{"country": "US"}},
	}
	for _, p := range probes {
		fmt.Printf("SBPPROBE %s %s\n", p.name, sbpHiddenProbeMatch(p.prop, p.op, p.value, p.ctx))
	}
}
