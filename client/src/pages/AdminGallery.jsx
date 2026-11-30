import { useCallback, useEffect, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import api from "../lib/api";
import { divisions } from "../data/divisions";
import { galleryImage } from "./Gallery";
import AdminNav from "../components/AdminNav";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import Select from "../components/ui/Select";
import { confirmAction, toast } from "../lib/alert";

export default function AdminGallery() {
  const [items, setItems] = useState(null);
  const [form, setForm] = useState({
    title: "",
    division: divisions[0].slug,
    caption: "",
  });
  const [file, setFile] = useState(null);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () => api.get("/gallery").then((r) => setItems(r.data)),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);

  const onFile = (e) => {
    const f = e.target.files[0];
    if (f && f.size > 5 * 1024 * 1024) {
      setMsg({ type: "error", text: "Image must be under 5 MB" });
      e.target.value = "";
      return;
    }
    setFile(f || null);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return setMsg({ type: "error", text: "Choose an image" });
    setBusy(true);
    setMsg({ type: "", text: "" });
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v));
    fd.append("image", file);
    try {
      await api.post("/admin/gallery", fd);
      setForm({ ...form, title: "", caption: "" });
      setFile(null);
      e.target.reset();
      setMsg({ type: "ok", text: "Added to the gallery" });
      load();
    } catch (err) {
      setMsg({
        type: "error",
        text: err.response?.data?.message || "Upload failed",
      });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (item) => {
    const done = await confirmAction({
      title: "Delete this photo?",
      text: `"${item.title}" will disappear from the public gallery.`,
      confirmText: "Yes, delete it",
      danger: true,
      onConfirm: () => api.delete(`/admin/gallery/${item._id}`),
    });
    if (done) {
      toast("success", "Removed from the gallery");
      load();
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <AdminNav />
      <p className="font-mono text-xs tracking-[0.2em] uppercase text-accent-dark">
        § Admin · Gallery
      </p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold">
        Manage the work gallery
      </h1>

      <form
        onSubmit={submit}
        className="mt-6 grid gap-4 rounded-2xl border border-line bg-white/60 p-5 md:grid-cols-2"
      >
        <Input
          label="Title"
          value={form.title}
          maxLength={80}
          required
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
        <Select
          label="Product family"
          value={form.division}
          onChange={(e) => setForm({ ...form, division: e.target.value })}
          options={divisions.map((d) => ({ value: d.slug, label: d.name }))}
        />
        <Input
          label="Caption"
          value={form.caption}
          maxLength={200}
          onChange={(e) => setForm({ ...form, caption: e.target.value })}
        />
        <label className="block">
          <span className="font-mono text-xs uppercase tracking-wider text-ink/70">
            Image (PNG, JPG or WebP, max 5 MB)
          </span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={onFile}
            className="mt-1 block w-full min-h-11 rounded-xl border border-line bg-white p-2"
          />
        </label>
        <div className="md:col-span-2 flex items-center gap-4">
          <Button type="submit" disabled={busy} className="cursor-pointer">
            {busy ? "Uploading…" : "Add to gallery"}
          </Button>
          {msg.text && (
            <p
              role="alert"
              className={`text-sm ${msg.type === "error" ? "text-red-600" : "text-accent-dark"}`}
            >
              {msg.text}
            </p>
          )}
        </div>
      </form>

      {!items ? (
        <Loader2 size={24} className="mx-auto animate-spin text-accent-dark" />
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((it) => (
            <li
              key={it._id}
              className="rounded-2xl border border-line bg-white/60 overflow-hidden"
            >
              <img
                src={galleryImage(it._id)}
                alt={it.title}
                loading="lazy"
                className="w-full aspect-[4/3] object-cover"
              />
              <div className="p-3 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display font-bold truncate">{it.title}</p>
                  <p className="font-mono text-[11px] text-ink/60">
                    {divisions.find((d) => d.slug === it.division)?.name}
                  </p>
                </div>
                <button
                  aria-label={`Delete ${it.title}`}
                  onClick={() => remove(it)}
                  className="p-2 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
