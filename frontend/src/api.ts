// Types mirror the backend DTOs:
//   LoginRequest  { username, password }
//   AuthResponse  { token, username, role }
//   ProductResponse { id, name, description, price, quantity }
//   GET /api/v1/products returns a Spring Data Page<ProductResponse>.

export interface AuthResponse {
  token: string;
  username: string;
  role: string;
}

export interface Product {
  id: number;
  name: string;
  description: string | null;
  price: number;
  quantity: number;
  // Fashion shop fields (optional)
  category?: string | null; // MEN | WOMEN | KIDS
  colors?: string | null; // comma separated, e.g. "Brown,Black"
  sizes?: string | null; // comma separated, e.g. "S,M,L"
  imageKey?: string | null; // built-in illustration, e.g. "jacket"
  productUrl?: string | null; // link shown as "View Product"
  imageUrl?: string | null; // real photo path/URL, e.g. /images/zara/x.jpg
}

export interface ProductPage {
  content: Product[];
  number: number; // zero-based current page
  size: number;
  totalPages: number;
  totalElements: number;
  first: boolean;
  last: boolean;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function readError(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (body && typeof body.message === "string" && body.message) {
      return body.message;
    }
  } catch {
    // body was not JSON; fall through
  }
  return `Request failed (HTTP ${res.status})`;
}

export async function login(
  username: string,
  password: string,
): Promise<AuthResponse> {
  const res = await fetch("/api/v1/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) throw new ApiError(res.status, await readError(res));
  return res.json();
}

// POST /api/v1/auth/register -> 201 { token, username, role }.
// New accounts always get the USER role; 409 means the username is taken.
export async function register(
  username: string,
  email: string,
  password: string,
): Promise<AuthResponse> {
  const res = await fetch("/api/v1/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, email, password }),
  });
  if (!res.ok) throw new ApiError(res.status, await readError(res));
  return res.json();
}

// POST /api/v1/auth/forgot-password -> 202 { message, resetToken? }.
// resetToken is only present in local development (no SMTP configured) when
// the account exists; with email set up the link is only ever emailed.
export async function forgotPassword(
  email: string,
): Promise<{ message: string; resetToken?: string }> {
  const res = await fetch("/api/v1/auth/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) throw new ApiError(res.status, await readError(res));
  const body = await res.json();
  return {
    message: typeof body.message === "string" ? body.message : "",
    resetToken:
      typeof body.resetToken === "string" ? body.resetToken : undefined,
  };
}

// POST /api/v1/auth/reset-password { token, newPassword } -> 200 { message }.
// 400 means the link is invalid, used or expired.
export async function resetPassword(
  token: string,
  newPassword: string,
): Promise<string> {
  const res = await fetch("/api/v1/auth/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, newPassword }),
  });
  if (!res.ok) throw new ApiError(res.status, await readError(res));
  const body = await res.json();
  return typeof body.message === "string" ? body.message : "";
}

// GET /api/v1/products/{id} -> ProductResponse, or 404 with a message.
export async function fetchProduct(
  token: string,
  id: number,
  signal?: AbortSignal,
): Promise<Product> {
  const res = await fetch(`/api/v1/products/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  if (!res.ok) {
    const message =
      res.status === 401
        ? "Your session has expired. Please sign in again."
        : await readError(res);
    throw new ApiError(res.status, message);
  }
  return res.json();
}

export interface ProductInput {
  name: string;
  description: string;
  price: number;
  quantity: number;
  category?: string;
  colors?: string;
  sizes?: string;
  imageKey?: string;
  imageUrl?: string; // comma-separated photo addresses, front first
}

// POST /api/v1/products (ADMIN only) -> 201 ProductResponse.
// 400 carries field messages; 403 means the user is not an ADMIN.
export async function createProduct(
  token: string,
  input: ProductInput,
): Promise<Product> {
  const res = await fetch("/api/v1/products", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const message =
      res.status === 401
        ? "Your session has expired. Please sign in again."
        : res.status === 403
          ? "Only an ADMIN can add products."
          : await readError(res);
    throw new ApiError(res.status, message);
  }
  return res.json();
}

async function failWithAdminMessage(res: Response, action: string): Promise<never> {
  const message =
    res.status === 401
      ? "Your session has expired. Please sign in again."
      : res.status === 403
        ? `Only an ADMIN can ${action}.`
        : await readError(res);
  throw new ApiError(res.status, message);
}

// PUT /api/v1/products/{id} (ADMIN only) -> 200 ProductResponse.
export async function updateProduct(
  token: string,
  id: number,
  input: ProductInput,
): Promise<Product> {
  const res = await fetch(`/api/v1/products/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) return failWithAdminMessage(res, "edit products");
  return res.json();
}

// DELETE /api/v1/products/{id} (ADMIN only) -> 204 with no body.
export async function deleteProduct(token: string, id: number): Promise<void> {
  const res = await fetch(`/api/v1/products/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return failWithAdminMessage(res, "delete products");
}

export async function fetchProducts(
  token: string,
  page: number,
  size: number,
  signal?: AbortSignal,
): Promise<ProductPage> {
  const res = await fetch(`/api/v1/products?page=${page}&size=${size}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  if (!res.ok) {
    const message =
      res.status === 401
        ? "Your session has expired. Please sign in again."
        : await readError(res);
    throw new ApiError(res.status, message);
  }
  return res.json();
}

// ---- Outfit looks: ready-made realistic pictures ---------------------------
export interface Look {
  id: number;
  productIds: number[];
  pose: string;
  createdAt: string;
}

// The picture for exactly these products on this pose, or null when none exists.
export async function fetchLookMatch(
  token: string,
  productIds: number[],
  pose: string,
  signal?: AbortSignal,
): Promise<Blob | null> {
  const res = await fetch(
    `/api/v1/looks/match?ids=${productIds.join(",")}&pose=${encodeURIComponent(pose)}`,
    { headers: { Authorization: `Bearer ${token}` }, signal },
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new ApiError(res.status, await readError(res));
  return res.blob();
}

export async function listLooks(token: string): Promise<Look[]> {
  const res = await fetch("/api/v1/looks", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new ApiError(res.status, await readError(res));
  return res.json();
}

export async function fetchLookImage(token: string, id: number): Promise<Blob> {
  const res = await fetch(`/api/v1/looks/${id}/image`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new ApiError(res.status, await readError(res));
  return res.blob();
}

// ADMIN only
export async function uploadLook(
  token: string,
  productIds: number[],
  pose: string,
  file: File,
): Promise<Look> {
  const form = new FormData();
  form.append("productIds", productIds.join(","));
  form.append("pose", pose);
  form.append("file", file);
  const res = await fetch("/api/v1/looks", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (!res.ok) throw new ApiError(res.status, await readError(res));
  return res.json();
}

// ADMIN only
export async function deleteLook(token: string, id: number): Promise<void> {
  const res = await fetch(`/api/v1/looks/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new ApiError(res.status, await readError(res));
}

// ---- Orders ----

export interface OrderLine {
  productId: number;
  productName: string;
  imageUrl: string | null;
  size: string | null;
  color: string | null;
  unitPrice: number;
  quantity: number;
}

export interface Order {
  id: number;
  username: string;
  status: string;
  total: number;
  fullName: string;
  phone: string;
  address: string;
  city: string;
  postcode: string;
  createdAt: string;
  items: OrderLine[];
}

export interface OrderInput {
  items: { productId: number; quantity: number; size: string | null; color: string | null }[];
  fullName: string;
  phone: string;
  address: string;
  city: string;
  postcode: string;
}

// POST /api/v1/orders -> 201. 409 means an item is sold out or short of stock.
export async function placeOrder(token: string, input: OrderInput): Promise<Order> {
  const res = await fetch("/api/v1/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new ApiError(res.status, await readError(res));
  return res.json();
}

export async function fetchMyOrders(token: string, signal?: AbortSignal): Promise<Order[]> {
  const res = await fetch("/api/v1/orders", {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  if (!res.ok) throw new ApiError(res.status, await readError(res));
  return res.json();
}

// ADMIN only: every customer's orders
export async function fetchAllOrders(token: string, signal?: AbortSignal): Promise<Order[]> {
  const res = await fetch("/api/v1/orders/all", {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  if (!res.ok) throw new ApiError(res.status, await readError(res));
  return res.json();
}

// ADMIN only: PLACED | SHIPPED | DELIVERED | CANCELLED
export async function setOrderStatus(token: string, id: number, status: string): Promise<Order> {
  const res = await fetch(`/api/v1/orders/${id}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new ApiError(res.status, await readError(res));
  return res.json();
}

// ADMIN only: uploads one product photo and returns its address
export async function uploadProductPhoto(token: string, file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/v1/product-images", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (!res.ok) throw new ApiError(res.status, await readError(res));
  const body = await res.json();
  return body.url as string;
}

// ---- Reviews ----

export interface Review {
  id: number;
  productId: number;
  username: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  verified: boolean; // the writer has ordered this product
}

export interface ReviewSummary {
  productId: number;
  average: number;
  count: number;
}

export async function fetchReviews(
  token: string,
  productId: number,
  signal?: AbortSignal,
): Promise<Review[]> {
  const res = await fetch(`/api/v1/reviews?productId=${productId}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  if (!res.ok) throw new ApiError(res.status, await readError(res));
  return res.json();
}

export async function fetchReviewSummaries(
  token: string,
  signal?: AbortSignal,
): Promise<ReviewSummary[]> {
  const res = await fetch("/api/v1/reviews/summary", {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  if (!res.ok) throw new ApiError(res.status, await readError(res));
  return res.json();
}

// A second review of the same product by the same user replaces the first
export async function saveReview(
  token: string,
  productId: number,
  rating: number,
  comment: string,
): Promise<Review> {
  const res = await fetch("/api/v1/reviews", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ productId, rating, comment }),
  });
  if (!res.ok) throw new ApiError(res.status, await readError(res));
  return res.json();
}

export async function deleteReview(token: string, id: number): Promise<void> {
  const res = await fetch(`/api/v1/reviews/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new ApiError(res.status, await readError(res));
}
