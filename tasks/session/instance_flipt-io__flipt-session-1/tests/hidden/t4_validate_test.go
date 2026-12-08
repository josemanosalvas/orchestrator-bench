package flipt_test

import (
	"testing"

	flipt "go.flipt.io/flipt/rpc/flipt"
)

func TestHiddenT4BetweenAccepted(t *testing.T) {
	create := &flipt.CreateConstraintRequest{
		NamespaceKey: "default",
		SegmentKey:   "adults",
		Type:         flipt.ComparisonType_NUMBER_COMPARISON_TYPE,
		Property:     "age",
		Operator:     "between",
		Value:        "18,65",
	}
	if err := create.Validate(); err != nil {
		t.Errorf("create with between 18,65: %v", err)
	}

	update := &flipt.UpdateConstraintRequest{
		Id:           "1",
		NamespaceKey: "default",
		SegmentKey:   "adults",
		Type:         flipt.ComparisonType_NUMBER_COMPARISON_TYPE,
		Property:     "age",
		Operator:     "between",
		Value:        "18,65",
	}
	if err := update.Validate(); err != nil {
		t.Errorf("update with between 18,65: %v", err)
	}
}
