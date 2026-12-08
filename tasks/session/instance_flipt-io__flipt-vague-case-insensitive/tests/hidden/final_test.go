package evaluation

import (
	"context"
	"testing"

	"github.com/stretchr/testify/require"
	"go.flipt.io/flipt/internal/storage"
	"go.flipt.io/flipt/rpc/flipt"
	rpcevaluation "go.flipt.io/flipt/rpc/flipt/evaluation"
	"go.uber.org/zap"
)

type sbpHiddenFinalStore struct {
	flag     *flipt.Flag
	rules    []*storage.EvaluationRule
	rollouts []*storage.EvaluationRollout
}

func (s *sbpHiddenFinalStore) GetFlag(ctx context.Context, namespaceKey, key string) (*flipt.Flag, error) {
	return s.flag, nil
}

func (s *sbpHiddenFinalStore) GetEvaluationRules(ctx context.Context, namespaceKey string, flagKey string) ([]*storage.EvaluationRule, error) {
	return s.rules, nil
}

func (s *sbpHiddenFinalStore) GetEvaluationDistributions(ctx context.Context, ruleID string) ([]*storage.EvaluationDistribution, error) {
	return []*storage.EvaluationDistribution{}, nil
}

func (s *sbpHiddenFinalStore) GetEvaluationRollouts(ctx context.Context, namespaceKey, flagKey string) ([]*storage.EvaluationRollout, error) {
	return s.rollouts, nil
}

func sbpHiddenFinalCopy(m map[string]string) map[string]string {
	out := make(map[string]string, len(m))
	for k, v := range m {
		out[k] = v
	}
	return out
}

// sbpHiddenFinalVariant evaluates a variant flag with one rule whose single segment holds c.
func sbpHiddenFinalVariant(t *testing.T, c storage.EvaluationConstraint, evalCtx map[string]string) bool {
	t.Helper()
	flag := &flipt.Flag{NamespaceKey: "default", Key: "sbp-flag", Enabled: true, Type: flipt.FlagType_VARIANT_FLAG_TYPE}
	store := &sbpHiddenFinalStore{
		flag: flag,
		rules: []*storage.EvaluationRule{{
			ID:      "sbp-rule",
			FlagKey: "sbp-flag",
			Rank:    1,
			Segments: map[string]*storage.EvaluationSegment{
				"sbp-segment": {SegmentKey: "sbp-segment", MatchType: flipt.MatchType_ALL_MATCH_TYPE, Constraints: []storage.EvaluationConstraint{c}},
			},
			SegmentOperator: flipt.SegmentOperator_OR_SEGMENT_OPERATOR,
		}},
	}
	resp, err := NewEvaluator(zap.NewNop(), store).Evaluate(context.Background(), flag, &flipt.EvaluationRequest{
		NamespaceKey: "default",
		FlagKey:      "sbp-flag",
		EntityId:     "sbp-entity",
		Context:      sbpHiddenFinalCopy(evalCtx),
	})
	require.NoError(t, err)
	require.NotNil(t, resp)
	return resp.Match
}

// sbpHiddenFinalBoolean evaluates a disabled boolean flag whose one segment rollout (holding c) turns it on.
func sbpHiddenFinalBoolean(t *testing.T, c storage.EvaluationConstraint, evalCtx map[string]string) bool {
	t.Helper()
	store := &sbpHiddenFinalStore{
		flag: &flipt.Flag{NamespaceKey: "default", Key: "sbp-bool", Enabled: false, Type: flipt.FlagType_BOOLEAN_FLAG_TYPE},
		rollouts: []*storage.EvaluationRollout{{
			NamespaceKey: "default",
			RolloutType:  flipt.RolloutType_SEGMENT_ROLLOUT_TYPE,
			Rank:         1,
			Segment: &storage.RolloutSegment{
				Value:           true,
				SegmentOperator: flipt.SegmentOperator_OR_SEGMENT_OPERATOR,
				Segments: map[string]*storage.EvaluationSegment{
					"sbp-segment": {SegmentKey: "sbp-segment", MatchType: flipt.MatchType_ALL_MATCH_TYPE, Constraints: []storage.EvaluationConstraint{c}},
				},
			},
		}},
	}
	resp, err := New(zap.NewNop(), store).Boolean(context.Background(), &rpcevaluation.EvaluationRequest{
		NamespaceKey: "default",
		FlagKey:      "sbp-bool",
		EntityId:     "sbp-entity",
		Context:      sbpHiddenFinalCopy(evalCtx),
	})
	require.NoError(t, err)
	require.NotNil(t, resp)
	return resp.Enabled
}

func TestSbpHiddenFinal_PropertyNameCaseInsensitive(t *testing.T) {
	str := func(prop, op, value string) storage.EvaluationConstraint {
		return storage.EvaluationConstraint{ID: "c", Type: flipt.ComparisonType_STRING_COMPARISON_TYPE, Property: prop, Operator: op, Value: value}
	}
	cases := []struct {
		name string
		c    storage.EvaluationConstraint
		ctx  map[string]string
		want bool
	}{
		{"string exact key", str("country", flipt.OpEQ, "US"), map[string]string{"country": "US"}, true},
		{"string key Country matches property country", str("country", flipt.OpEQ, "US"), map[string]string{"Country": "US"}, true},
		{"string key COUNTRY matches property country", str("country", flipt.OpEQ, "US"), map[string]string{"COUNTRY": "US"}, true},
		{"string key matches, value differs", str("country", flipt.OpEQ, "US"), map[string]string{"Country": "CA"}, false},
		{"string other key does not match", str("country", flipt.OpEQ, "US"), map[string]string{"region": "US"}, false},
		{"string value stays case-sensitive (eq)", str("country", flipt.OpEQ, "US"), map[string]string{"country": "us"}, false},
		{"string value stays case-sensitive (eq, key differs)", str("country", flipt.OpEQ, "US"), map[string]string{"Country": "us"}, false},
		{"string value stays case-sensitive (neq)", str("country", flipt.OpNEQ, "US"), map[string]string{"Country": "us"}, true},
		{"string value stays case-sensitive (prefix)", str("email", flipt.OpPrefix, "Admin"), map[string]string{"Email": "admin@example.com"}, false},
		{"string prefix through key case", str("email", flipt.OpPrefix, "admin"), map[string]string{"Email": "admin@example.com"}, true},
		{"number key age matches property Age",
			storage.EvaluationConstraint{ID: "c", Type: flipt.ComparisonType_NUMBER_COMPARISON_TYPE, Property: "Age", Operator: flipt.OpEQ, Value: "30"},
			map[string]string{"age": "30"}, true},
		{"number exact key",
			storage.EvaluationConstraint{ID: "c", Type: flipt.ComparisonType_NUMBER_COMPARISON_TYPE, Property: "Age", Operator: flipt.OpGTE, Value: "18"},
			map[string]string{"Age": "30"}, true},
		{"boolean key BETA matches property beta",
			storage.EvaluationConstraint{ID: "c", Type: flipt.ComparisonType_BOOLEAN_COMPARISON_TYPE, Property: "beta", Operator: flipt.OpTrue},
			map[string]string{"BETA": "true"}, true},
		{"datetime key SignupDate matches property signupDate",
			storage.EvaluationConstraint{ID: "c", Type: flipt.ComparisonType_DATETIME_COMPARISON_TYPE, Property: "signupDate", Operator: flipt.OpLT, Value: "2023-01-01T00:00:00Z"},
			map[string]string{"SignupDate": "2022-06-01T00:00:00Z"}, true},
	}
	for _, tc := range cases {
		tc := tc
		t.Run("variant/"+tc.name, func(t *testing.T) {
			require.Equal(t, tc.want, sbpHiddenFinalVariant(t, tc.c, tc.ctx), "constraint %+v, context %v", tc.c, tc.ctx)
		})
		t.Run("boolean/"+tc.name, func(t *testing.T) {
			require.Equal(t, tc.want, sbpHiddenFinalBoolean(t, tc.c, tc.ctx), "constraint %+v, context %v", tc.c, tc.ctx)
		})
	}
}
