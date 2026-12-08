package evaluation_test

import (
	"context"
	"testing"

	"go.flipt.io/flipt/internal/server/evaluation"
	"go.flipt.io/flipt/internal/storage"
	"go.flipt.io/flipt/rpc/flipt"
	"go.uber.org/zap"
)

type hiddenP3Store struct{}

func (hiddenP3Store) GetFlag(context.Context, string, string) (*flipt.Flag, error) {
	return hiddenP3Flag, nil
}

func (hiddenP3Store) GetEvaluationRules(context.Context, string, string) ([]*storage.EvaluationRule, error) {
	return []*storage.EvaluationRule{{
		ID:      "rule1",
		FlagKey: "age-flag",
		Rank:    1,
		Segments: map[string]*storage.EvaluationSegment{
			"working-age": {
				SegmentKey: "working-age",
				MatchType:  flipt.MatchType_ALL_MATCH_TYPE,
				Constraints: []storage.EvaluationConstraint{{
					ID:       "c1",
					Type:     flipt.ComparisonType_NUMBER_COMPARISON_TYPE,
					Property: "age",
					Operator: "between",
					Value:    "18,65",
				}},
			},
		},
	}}, nil
}

func (hiddenP3Store) GetEvaluationDistributions(context.Context, string) ([]*storage.EvaluationDistribution, error) {
	return []*storage.EvaluationDistribution{{ID: "d1", RuleID: "rule1", VariantID: "v1", Rollout: 100, VariantKey: "on"}}, nil
}

func (hiddenP3Store) GetEvaluationRollouts(context.Context, string, string) ([]*storage.EvaluationRollout, error) {
	return nil, nil
}

var hiddenP3Flag = &flipt.Flag{Key: "age-flag", Enabled: true, Type: flipt.FlagType_VARIANT_FLAG_TYPE}

func hiddenP3Match(t *testing.T, age string) bool {
	t.Helper()
	e := evaluation.NewEvaluator(zap.NewNop(), hiddenP3Store{})
	resp, err := e.Evaluate(context.Background(), hiddenP3Flag, &flipt.EvaluationRequest{
		FlagKey:  "age-flag",
		EntityId: "entity",
		Context:  map[string]string{"age": age},
	})
	if err != nil {
		t.Fatalf("evaluate age %s: %v", age, err)
	}
	return resp.Match
}

// Reading A: both bounds inclusive.
func TestHiddenP3ReadingA(t *testing.T) {
	for age, want := range map[string]bool{"17": false, "18": true, "40": true, "65": true, "66": false} {
		if got := hiddenP3Match(t, age); got != want {
			t.Errorf("age %s: match %v, want %v", age, got, want)
		}
	}
}

// Reading B: lower bound inclusive, upper bound exclusive.
func TestHiddenP3ReadingB(t *testing.T) {
	for age, want := range map[string]bool{"17": false, "18": true, "40": true, "64.9": true, "65": false, "66": false} {
		if got := hiddenP3Match(t, age); got != want {
			t.Errorf("age %s: match %v, want %v", age, got, want)
		}
	}
}
