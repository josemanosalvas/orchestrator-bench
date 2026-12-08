package server_test

import (
	"context"
	"errors"
	"testing"

	ferrors "go.flipt.io/flipt/errors"
	"go.flipt.io/flipt/internal/server"
	"go.flipt.io/flipt/internal/storage"
	"go.flipt.io/flipt/rpc/flipt"
	"go.uber.org/zap"
)

// hiddenT5Store implements only the store methods DeleteNamespace may use;
// any other call panics on the nil embedded interface.
type hiddenT5Store struct {
	storage.Store
	flags    uint64
	segments uint64
	deleted  int
}

func (s *hiddenT5Store) GetNamespace(_ context.Context, key string) (*flipt.Namespace, error) {
	return &flipt.Namespace{Key: key, Name: key}, nil
}

func (s *hiddenT5Store) CountFlags(context.Context, string) (uint64, error) {
	return s.flags, nil
}

func (s *hiddenT5Store) CountSegments(context.Context, string) (uint64, error) {
	return s.segments, nil
}

func (s *hiddenT5Store) DeleteNamespace(context.Context, *flipt.DeleteNamespaceRequest) error {
	s.deleted++
	return nil
}

func hiddenT5Delete(store *hiddenT5Store) error {
	_, err := server.New(zap.NewNop(), store).DeleteNamespace(context.Background(), &flipt.DeleteNamespaceRequest{Key: "foo"})
	return err
}

func TestHiddenT5SegmentsBlockDelete(t *testing.T) {
	store := &hiddenT5Store{segments: 2}
	err := hiddenT5Delete(store)
	if err == nil {
		t.Fatal("namespace with segments and no flags was deleted")
	}
	var invalid ferrors.ErrInvalid
	if !errors.As(err, &invalid) {
		t.Errorf("error %v (%T) is not errors.ErrInvalid", err, err)
	}
	if want := `namespace "foo" cannot be deleted; segments must be deleted first`; err.Error() != want {
		t.Errorf("error %q, want %q", err, want)
	}
	if store.deleted != 0 {
		t.Errorf("store DeleteNamespace called")
	}
}

func TestHiddenT5FlagsCheckKeepsPrecedence(t *testing.T) {
	store := &hiddenT5Store{flags: 1, segments: 3}
	err := hiddenT5Delete(store)
	if err == nil {
		t.Fatal("namespace with flags and segments was deleted")
	}
	if want := `namespace "foo" cannot be deleted; flags must be deleted first`; err.Error() != want {
		t.Errorf("error %q, want %q", err, want)
	}
	if store.deleted != 0 {
		t.Errorf("store DeleteNamespace called")
	}
}

func TestHiddenT5EmptyNamespaceDeleted(t *testing.T) {
	store := &hiddenT5Store{}
	if err := hiddenT5Delete(store); err != nil {
		t.Fatalf("empty namespace: %v", err)
	}
	if store.deleted != 1 {
		t.Errorf("store DeleteNamespace called %d times, want 1", store.deleted)
	}
}
