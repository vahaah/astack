# When to Mock

Mock only at system edges, for these dependencies:

- External APIs, such as payments and email.
- Time and randomness.

Use a real isolated test database and temporary files.
Do not mock the database or file system.

Do not mock your own classes, modules or internal collaborators.

## Design for a fake

Pass each edge dependency as an argument. Prefer an SDK-style operation for each action to a generic fetcher with conditional logic:

```typescript
// GOOD: Each function is independently mockable
const api = {
  getUser: (id) => fetch(`/users/${id}`),
  getOrders: (userId) => fetch(`/users/${userId}/orders`),
  createOrder: (data) => fetch('/orders', { method: 'POST', body: data }),
};

// BAD: Mocking requires conditional logic inside the mock
const api = {
  fetch: (endpoint, options) => fetch(endpoint, options),
};
```

The SDK form gives each mock one result shape.
