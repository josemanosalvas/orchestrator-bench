package ext_test

import (
	"context"
	"strings"
	"testing"

	"go.flipt.io/flipt/internal/ext"
	"go.flipt.io/flipt/rpc/flipt"
)

// hiddenT2Creator fails the test on any call: a dry run must not use the Creator.
type hiddenT2Creator struct{ t *testing.T }

func (c hiddenT2Creator) fail(name string) { c.t.Errorf("dry run called Creator.%s", name) }

func (c hiddenT2Creator) GetNamespace(context.Context, *flipt.GetNamespaceRequest) (*flipt.Namespace, error) {
	c.fail("GetNamespace")
	return &flipt.Namespace{}, nil
}
func (c hiddenT2Creator) CreateNamespace(context.Context, *flipt.CreateNamespaceRequest) (*flipt.Namespace, error) {
	c.fail("CreateNamespace")
	return &flipt.Namespace{}, nil
}
func (c hiddenT2Creator) CreateFlag(_ context.Context, r *flipt.CreateFlagRequest) (*flipt.Flag, error) {
	c.fail("CreateFlag")
	return &flipt.Flag{Key: r.Key}, nil
}
func (c hiddenT2Creator) CreateVariant(_ context.Context, r *flipt.CreateVariantRequest) (*flipt.Variant, error) {
	c.fail("CreateVariant")
	return &flipt.Variant{Key: r.Key}, nil
}
func (c hiddenT2Creator) CreateSegment(_ context.Context, r *flipt.CreateSegmentRequest) (*flipt.Segment, error) {
	c.fail("CreateSegment")
	return &flipt.Segment{Key: r.Key}, nil
}
func (c hiddenT2Creator) CreateConstraint(context.Context, *flipt.CreateConstraintRequest) (*flipt.Constraint, error) {
	c.fail("CreateConstraint")
	return &flipt.Constraint{}, nil
}
func (c hiddenT2Creator) CreateRule(context.Context, *flipt.CreateRuleRequest) (*flipt.Rule, error) {
	c.fail("CreateRule")
	return &flipt.Rule{}, nil
}
func (c hiddenT2Creator) CreateDistribution(context.Context, *flipt.CreateDistributionRequest) (*flipt.Distribution, error) {
	c.fail("CreateDistribution")
	return &flipt.Distribution{}, nil
}
func (c hiddenT2Creator) CreateRollout(context.Context, *flipt.CreateRolloutRequest) (*flipt.Rollout, error) {
	c.fail("CreateRollout")
	return &flipt.Rollout{}, nil
}

func hiddenT2DryRun(t *testing.T, doc string) error {
	t.Helper()
	return ext.NewImporter(hiddenT2Creator{t: t}, ext.WithDryRun()).Import(context.Background(), strings.NewReader(doc))
}

func TestHiddenT2DuplicateFlagKey(t *testing.T) {
	doc := `flags:
  - key: checkout-redesign
    name: First
    enabled: true
    variants:
      - key: a
  - key: other-flag
    name: Other
  - key: checkout-redesign
    name: Second
    variants:
      - key: b
`
	err := hiddenT2DryRun(t, doc)
	if err == nil {
		t.Fatal("dry run accepted two flags with the same key")
	}
	if !strings.Contains(err.Error(), "checkout-redesign") {
		t.Fatalf("error %q does not name the key", err)
	}
}

func TestHiddenT2DuplicateSegmentKey(t *testing.T) {
	doc := `flags:
  - key: f
    name: f
segments:
  - key: beta-testers
    name: First
    match_type: ALL_MATCH_TYPE
  - key: staff
    name: Staff
    match_type: ANY_MATCH_TYPE
  - key: beta-testers
    name: Second
    match_type: ANY_MATCH_TYPE
`
	err := hiddenT2DryRun(t, doc)
	if err == nil {
		t.Fatal("dry run accepted two segments with the same key")
	}
	if !strings.Contains(err.Error(), "beta-testers") {
		t.Fatalf("error %q does not name the key", err)
	}
}

func TestHiddenT2FlagAndSegmentShareKey(t *testing.T) {
	doc := `flags:
  - key: shared-key
    name: Flag
    variants:
      - key: a
    rules:
      - segment: shared-key
        distributions:
          - variant: a
            rollout: 100
segments:
  - key: shared-key
    name: Segment
    match_type: ALL_MATCH_TYPE
`
	if err := hiddenT2DryRun(t, doc); err != nil {
		t.Fatalf("a flag and a segment sharing a key: got %v", err)
	}
}
