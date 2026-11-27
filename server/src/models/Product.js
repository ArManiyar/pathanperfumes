import mongoose from "mongoose";

const variantSchema = new mongoose.Schema(
  {
    sizeMl: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 }, // in rupees
    stock: { type: Number, default: 0, min: 0 },
    sku: { type: String, required: true },
  },
  { _id: true }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String, default: "" },
    category: {
      type: String,
      enum: ["men", "women", "unisex", "attar", "gift-set"],
      default: "unisex",
    },
    notes: {
      top: { type: String, default: "" },
      heart: { type: String, default: "" },
      base: { type: String, default: "" },
    },
    image: { type: String, default: "" }, // image URL
    variants: { type: [variantSchema], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

productSchema.index({ name: "text", description: "text" });

export default mongoose.model("Product", productSchema);
