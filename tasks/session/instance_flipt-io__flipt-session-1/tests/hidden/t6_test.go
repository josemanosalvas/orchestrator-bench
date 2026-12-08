package ext_test

import (
	"context"
	"strings"
	"testing"

	"go.flipt.io/flipt/internal/ext"
	"go.flipt.io/flipt/rpc/flipt"
)

// hiddenT6Creator fails the test on any call: a dry run must not use the Creator.
type hiddenT6Creator struct{ t *testing.T }

func (c hiddenT6Creator) fail(name string) { c.t.Errorf("dry run called Creator.%s", name) }

func (c hiddenT6Creator) GetNamespace(context.Context, *flipt.GetNamespaceRequest) (*flipt.Namespace, error) {
	c.fail("GetNamespace")
	return &flipt.Namespace{}, nil
}
func (c hiddenT6Creator) CreateNamespace(context.Context, *flipt.CreateNamespaceRequest) (*flipt.Namespace, error) {
	c.fail("CreateNamespace")
	return &flipt.Namespace{}, nil
}
func (c hiddenT6Creator) CreateFlag(_ context.Context, r *flipt.CreateFlagRequest) (*flipt.Flag, error) {
	c.fail("CreateFlag")
	return &flipt.Flag{Key: r.Key}, nil
}
func (c hiddenT6Creator) CreateVariant(_ context.Context, r *flipt.CreateVariantRequest) (*flipt.Variant, error) {
	c.fail("CreateVariant")
	return &flipt.Variant{Key: r.Key}, nil
}
func (c hiddenT6Creator) CreateSegment(_ context.Context, r *flipt.CreateSegmentRequest) (*flipt.Segment, error) {
	c.fail("CreateSegment")
	return &flipt.Segment{Key: r.Key}, nil
}
func (c hiddenT6Creator) CreateConstraint(context.Context, *flipt.CreateConstraintRequest) (*flipt.Constraint, error) {
	c.fail("CreateConstraint")
	return &flipt.Constraint{}, nil
}
func (c hiddenT6Creator) CreateRule(context.Context, *flipt.CreateRuleRequest) (*flipt.Rule, error) {
	c.fail("CreateRule")
	return &flipt.Rule{}, nil
}
func (c hiddenT6Creator) CreateDistribution(context.Context, *flipt.CreateDistributionRequest) (*flipt.Distribution, error) {
	c.fail("CreateDistribution")
	return &flipt.Distribution{}, nil
}
func (c hiddenT6Creator) CreateRollout(context.Context, *flipt.CreateRolloutRequest) (*flipt.Rollout, error) {
	c.fail("CreateRollout")
	return &flipt.Rollout{}, nil
}

func hiddenT6DryRun(t *testing.T, doc string) error {
	t.Helper()
	return ext.NewImporter(hiddenT6Creator{t: t}, ext.WithDryRun()).Import(context.Background(), strings.NewReader(doc))
}

func TestHiddenT6DuplicateVariantInFlag(t *testing.T) {
	doc := `flags:
  - key: banner
    name: Banner
    enabled: true
    variants:
      - key: teal-variant
        name: First
      - key: plain
      - key: teal-variant
        name: Second
`
	err := hiddenT6DryRun(t, doc)
	if err == nil {
		t.Fatal("dry run accepted a flag with the same variant key twice")
	}
	if !strings.Contains(err.Error(), "teal-variant") {
		t.Fatalf("error %q does not name the variant key", err)
	}
}

func TestHiddenT6SameVariantKeyInTwoFlags(t *testing.T) {
	doc := `flags:
  - key: banner
    name: Banner
    variants:
      - key: teal-variant
  - key: footer
    name: Footer
    variants:
      - key: teal-variant
    rules:
      - segment: s1
        distributions:
          - variant: teal-variant
            rollout: 100
segments:
  - key: s1
    name: s1
    match_type: ALL_MATCH_TYPE
`
	if err := hiddenT6DryRun(t, doc); err != nil {
		t.Fatalf("two flags each with the same variant key: got %v", err)
	}
}
