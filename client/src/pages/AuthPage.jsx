import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";

export default function AuthPage({ mode }) {
  const location = useLocation();
  const from = location.state?.from;
  const isLogin = mode === "login";
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const user = isLogin
        ? await login(form.email, form.password)
        : await register(form.name, form.email, form.password);
      //   navigate(user.role === "admin" ? "/admin" : "/dashboard");
      if (from && user.role !== "admin")
        navigate(from.pathname, { replace: true, state: from.state });
      else navigate(user.role === "admin" ? "/admin" : "/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto max-w-md px-4 py-16">
      <p className="font-mono text-xs tracking-[0.2em] uppercase text-accent-dark mb-3">
        § {isLogin ? "Sign in" : "Create account"}
      </p>
      <h1 className="font-display text-4xl font-bold mb-8">
        {isLogin ? "Welcome" : "Join"}{" "}
        <span className="font-serif italic font-normal text-accent">
          {isLogin ? "back." : "us."}
        </span>
      </h1>

      <form onSubmit={onSubmit} className="space-y-4">
        {!isLogin && (
          <Input
            label="Name"
            name="name"
            value={form.name}
            onChange={onChange}
            required
          />
        )}
        <Input
          label="Email"
          type="email"
          name="email"
          value={form.email}
          onChange={onChange}
          required
        />
        <Input
          label="Password"
          type="password"
          name="password"
          value={form.password}
          onChange={onChange}
          required
          minLength={6}
        />
        {error && (
          <p className="text-red-600 text-sm" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy} className="w-full cursor-pointer">
          {busy ? "Please wait…" : isLogin ? "Sign in" : "Create account"}
        </Button>
      </form>

      <p className="mt-6 text-sm text-ink/70">
        {isLogin ? "New here? " : "Already registered? "}
        <Link
          className="underline text-accent-dark"
          to={isLogin ? "/signup" : "/login"}
        >
          {isLogin ? "Create an account" : "Sign in"}
        </Link>
      </p>
    </section>
  );
}
