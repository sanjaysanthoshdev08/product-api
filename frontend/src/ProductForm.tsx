import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError, uploadProductPhoto } from "./api";
import type { ProductInput } from "./api";
import { imageList } from "./fashion";
import { IMAGE_KEYS } from "./ProductArt";
import "./productphotos.css";

const MAX_PHOTOS = 6;
const PHOTO_LABELS = ["Front", "Back", "Detail", "Detail", "Detail", "Detail"];

interface Props {
  initial?: ProductInput;
  submitLabel: string;
  submittingLabel: string;
  error: string | null;
  submitting: boolean;
  onSubmit: (input: ProductInput) => void;
  onCancel: () => void;
  // When given, photos can be uploaded from this form
  token?: string;
  onUnauthorized?: () => void;
}

// Shared by the Add and Edit pages. Field values are held as strings while
// typing and converted to numbers on submit.
export default function ProductForm({
  initial,
  submitLabel,
  submittingLabel,
  error,
  submitting,
  onSubmit,
  onCancel,
  token,
  onUnauthorized,
}: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [price, setPrice] = useState(initial ? String(initial.price) : "");
  const [quantity, setQuantity] = useState(
    initial ? String(initial.quantity) : "",
  );
  const [category, setCategory] = useState(initial?.category ?? "");
  const [colors, setColors] = useState(initial?.colors ?? "");
  const [sizes, setSizes] = useState(initial?.sizes ?? "");
  const [imageKey, setImageKey] = useState(initial?.imageKey ?? "");
  const [photos, setPhotos] = useState<string[]>(() => imageList(initial?.imageUrl));
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  async function addPhotos(files: FileList | null) {
    if (!files || files.length === 0 || !token) return;
    setPhotoError(null);
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        if (photos.length + 1 > MAX_PHOTOS) {
          setPhotoError(`You can add up to ${MAX_PHOTOS} photos.`);
          break;
        }
        const url = await uploadProductPhoto(token, file);
        setPhotos((old) => (old.length < MAX_PHOTOS ? [...old, url] : old));
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized?.();
      } else {
        setPhotoError(
          err instanceof ApiError ? err.message : "Could not upload. Is the backend running?",
        );
      }
    } finally {
      setUploading(false);
    }
  }

  function makeFirst(i: number) {
    setPhotos((old) => [old[i], ...old.filter((_, n) => n !== i)]);
  }

  function removePhoto(i: number) {
    setPhotos((old) => old.filter((_, n) => n !== i));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSubmit({
      name: name.trim(),
      description: description.trim(),
      price: Number(price),
      quantity: Number(quantity),
      category,
      colors: colors.trim(),
      sizes: sizes.trim(),
      imageKey,
      // sent only when there are photos, or to clear photos that were there before
      imageUrl: photos.length ? photos.join(",") : initial?.imageUrl ? "" : undefined,
    });
  }

  return (
    <form className="card form" onSubmit={handleSubmit}>
      <label>
        Name
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
        />
      </label>
      <label>
        Description (optional)
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
        />
      </label>
      <label>
        Price
        <input
          type="number"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          min="0.01"
          step="0.01"
          required
        />
      </label>
      <label>
        Quantity
        <input
          type="number"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          min="0"
          step="1"
          required
        />
      </label>
      <label>
        Category (optional)
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">None</option>
          <option value="MEN">Men</option>
        </select>
      </label>
      <label>
        Colors (optional, comma separated)
        <input
          value={colors}
          onChange={(e) => setColors(e.target.value)}
          placeholder="Brown, Black"
        />
      </label>
      <label>
        Sizes (optional, comma separated)
        <input
          value={sizes}
          onChange={(e) => setSizes(e.target.value)}
          placeholder="XS, S, M, L, XL"
        />
      </label>
      <label>
        Picture (optional)
        <select value={imageKey} onChange={(e) => setImageKey(e.target.value)}>
          <option value="">Default</option>
          {IMAGE_KEYS.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
      </label>
      {token && (
        <div className="pp-box">
          <span className="pp-label">Photos (optional)</span>
          <p className="pp-hint">
            Add the front photo first, then the back. Up to {MAX_PHOTOS} photos, JPG, PNG or WebP, 5 MB each.
          </p>
          {photos.length > 0 && (
            <div className="pp-list">
              {photos.map((url, i) => (
                <div className="pp-item" key={url}>
                  <img src={url} alt={`Photo ${i + 1}`} />
                  <span className="pp-tag">{PHOTO_LABELS[i] ?? "Detail"}</span>
                  {i > 0 && (
                    <button type="button" className="secondary" onClick={() => makeFirst(i)}>
                      Make first
                    </button>
                  )}
                  <button type="button" className="secondary" onClick={() => removePhoto(i)}>
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={uploading || photos.length >= MAX_PHOTOS}
            aria-label="Add photos"
            onChange={(e) => {
              void addPhotos(e.target.files);
              e.target.value = "";
            }}
          />
          {uploading && <p className="pp-busy">Uploading…</p>}
          {photoError && (
            <p className="pp-error" role="alert">
              {photoError}
            </p>
          )}
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button type="button" className="secondary" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" disabled={submitting || uploading}>
          {submitting ? submittingLabel : submitLabel}
        </button>
      </div>
    </form>
  );
}
