package qrdx

import "encoding/json"

// Ptr returns a pointer to v, for optional fields whose zero value is a
// value you might mean: qrdx.Ptr(0.0), qrdx.Ptr(false).
func Ptr[T any](v T) *T { return &v }

// Nullable is an update field that null clears. Its zero value leaves the
// field as it is; [Set] gives it a value and [Clear] sends null.
type Nullable[T any] struct {
	value T
	state nullableState
}

type nullableState uint8

const (
	unset nullableState = iota
	set
	cleared
)

// Set returns a [Nullable] that sets the field to v.
func Set[T any](v T) Nullable[T] { return Nullable[T]{value: v, state: set} }

// Clear returns a [Nullable] that clears the field (sends null).
func Clear[T any]() Nullable[T] { return Nullable[T]{state: cleared} }

// IsZero reports whether n leaves the field as it is, so `json:",omitzero"`
// leaves it out of the request.
func (n Nullable[T]) IsZero() bool { return n.state == unset }

// Get returns the value and whether n sets one.
func (n Nullable[T]) Get() (T, bool) { return n.value, n.state == set }

// MarshalJSON writes the value, or null.
func (n Nullable[T]) MarshalJSON() ([]byte, error) {
	if n.state != set {
		return []byte("null"), nil
	}
	return json.Marshal(n.value)
}

// UnmarshalJSON reads a value, or null as [Clear].
func (n *Nullable[T]) UnmarshalJSON(data []byte) error {
	if string(data) == "null" {
		*n = Clear[T]()
		return nil
	}
	var v T
	if err := json.Unmarshal(data, &v); err != nil {
		return err
	}
	*n = Set(v)
	return nil
}
