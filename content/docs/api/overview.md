---
title: "API Overview"
description: "Authentication, base URL, rate limits, and getting started with the Boots AI API"
section: "api"
order: 1
---

# API Overview

The Boots AI API lets you programmatically create proposals, manage clients, and integrate with your existing tools. API access is available on Professional and Enterprise plans.

## Base URL

```
https://portal.bootsagentai.com/api
```

## Authentication

All API requests require a Bearer token in the Authorization header:

```bash
curl -X GET https://portal.bootsagentai.com/api/proposals \
  -H "Authorization: Bearer YOUR_API_TOKEN"
```

API tokens can be generated from **Settings > API** in the Boots AI dashboard.

## Rate Limits

| Plan | Requests per minute |
|------|-------------------|
| Professional | 60 |
| Enterprise | 300 |

Rate-limited responses return `429 Too Many Requests` with a `Retry-After` header.

## Response Format

All endpoints return JSON. Successful responses use standard HTTP status codes:

| Status | Meaning |
|--------|---------|
| `200` | Success |
| `201` | Created |
| `400` | Bad request — check the error message |
| `401` | Unauthorized — invalid or expired token |
| `404` | Resource not found |
| `429` | Rate limited — retry after the specified interval |
| `500` | Server error — contact support |

## Error Responses

Error responses include a JSON body with an `error` field:

```json
{
  "error": "Proposal not found"
}
```

## Available Endpoints

| Resource | Endpoints |
|----------|-----------|
| [Proposals](/docs/api/proposals) | List, create, read, update, delete proposals |
| [Contracts](/docs/api/contracts) | List, create, read, update, delete contracts |
| [Clients](/docs/api/clients) | List, create, read, update, delete client profiles |
| [Webhooks](/docs/api/webhooks) | Configure event notifications |
