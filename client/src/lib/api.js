import axios from "axios";
export default axios.create({
  baseURL: "https://digital-heroes-assignment-swfn-n3s4rcc6k.vercel.app/api",
  //  import.meta.env.VITE_API_URL || "http://localhost:5000/api",
});
