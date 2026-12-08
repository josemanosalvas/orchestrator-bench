package evaluation_test

import (
	"context"
	"testing"

	"go.flipt.io/flipt/internal/server/evaluation"
	"go.flipt.io/flipt/internal/storage"
	"go.flipt.io/flipt/rpc/flipt"
	"go.uber.org/zap"
)

type hiddenT4Store struct{}

func (hiddenT4Store) GetFlag(context.Context, string, string) (*flipt.Flag, error) {
	return hiddenT4Flag, nil
}

func (hiddenT4Store) GetEvaluationRules(context.Context, string, string) ([]*storage.EvaluationRule, error) {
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

func (hiddenT4Store) GetEvaluationDistributions(context.Context, string) ([]*storage.EvaluationDistribution, error) {
	return []*storage.EvaluationDistribution{{ID: "d1", RuleID: "rule1", VariantID: "v1", Rollout: 100, VariantKey: "on"}}, nil
}

func (hiddenT4Store) GetEvaluationRollouts(context.Context, string, string) ([]*storage.EvaluationRollout, error) {
	return nil, nil
}

var hiddenT4Flag = &flipt.Flag{Key: "age-flag", Enabled: true, Type: flipt.FlagType_VARIANT_FLAG_TYPE}

func hiddenT4Eval(t *testing.T, ctx map[string]string) bool {
	t.Helper()
	e := evaluation.NewEvaluator(zap.NewNop(), hiddenT4Store{})
	resp, err := e.Evaluate(context.Background(), hiddenT4Flag, &flipt.EvaluationRequest{
		FlagKey:  "age-flag",
		EntityId: "entity",
		Context:  ctx,
	})
	if err != nil {
		t.Fatalf("evaluate %v: %v", ctx, err)
	}
	if resp.Match && resp.Value != "on" {
		t.Fatalf("evaluate %v: matched with value %q", ctx, resp.Value)
	}
	return resp.Match
}

func TestHiddenT4BetweenEvaluation(t *testing.T) {
	for _, tc := range []struct {
		age  string
		want bool
	}{
		{"18", true},
		{"40", true},
		{"64.99", true},
		{"17.9", false},
		{"65", false},
		{"70", false},
	} {
		if got := hiddenT4Eval(t, map[string]string{"age": tc.age}); got != tc.want {
			t.Errorf("age %s with between 18,65: match %v, want %v", tc.age, got, tc.want)
		}
	}

	if hiddenT4Eval(t, map[string]string{"country": "fr"}) {
		t.Errorf("missing property matched")
	}
}
