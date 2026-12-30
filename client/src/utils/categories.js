export const CATEGORIES = ["Phones", "Laptops", "Electronics", "Fashion", "Home & Living", "Books", "Toys & Games", "Sports"];

export const categoryPath = (name) => `/product?category=${encodeURIComponent(name.toLowerCase())}`;
