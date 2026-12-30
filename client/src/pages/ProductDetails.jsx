import Button from "../components/Button";
import PageContainer from "../components/PageContainer";
import toast from "react-hot-toast";
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import API from "../services/api"
import prod from "/public/images.jfif"

function ProductDetails() {
  const { id } = useParams();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [reviews, setReviews] = useState([]);
const [reviewLoading, setReviewLoading] = useState(true);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const res = await API.get(`/products/${id}`);
        setProduct(res.data);
      } catch (error) {
        console.log(error.response?.data);
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
  }, [id]);
  useEffect(() => {

  const fetchReviews = async()=>{

    try{

      const res = await API.get(
        `/reviews/product/${id}`
      );

      setReviews(res.data);

    }

    catch(error){
      console.log(error.response?.data);
    }

    finally{

      setReviewLoading(false);

    }

  };


  fetchReviews();

},[id]);

  if (loading) return <h2 className="text-center mt-10">Loading....</h2>;
  if (!product) return <h2 className="text-center mt-10">Product not found!</h2>;

  const handleAddToCart = async () => {
    const token = localStorage.getItem("token");
    if (!token) return toast.error("Please login to add items to your cart.");

    try {
      await API.post("/cart", { productId: product._id, quantity: qty }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      window.dispatchEvent(new Event("cartUpdated"));
      toast.success("Added to Cart");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not add to cart");
    }
  };

  const rating = Math.round(product.averageRating || 0);
  const sellerName = [product.seller?.firstName, product.seller?.lastName].filter(Boolean).join(" ");
  const step = "h-9 w-9 rounded-lg border border-gray-300";

  return (
    <PageContainer>
      <div className="grid gap-6 md:grid-cols-2 md:gap-10">
        <div className="flex h-72 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-gray-50 md:h-[26rem]">
          <img src={product.image || prod} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = prod; }} alt={product.name} className="h-full w-full object-contain" />
        </div>

        <div className="space-y-4">
          <h1 className="text-2xl font-bold text-gray-900">{product.name}</h1>
          <p className="text-sm text-gray-500">
            <span className="text-yellow-400">{"★".repeat(rating)}{"☆".repeat(5 - rating)}</span>{" "}
            {Number(product.averageRating || 0).toFixed(1)} ({product.numReviews || 0} reviews)
          </p>
          <p className="text-2xl font-bold text-gray-900">ETB {product.price}</p>
          <p className="text-sm text-gray-500">{product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}</p>

          <div className="flex items-center gap-3">
            <button aria-label="Decrease quantity" className={step} onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
            <span>{qty}</span>
            <button aria-label="Increase quantity" className={step} onClick={() => setQty((q) => Math.min(product.stock ?? q + 1, q + 1))}>+</button>
          </div>

          <Button onClick={handleAddToCart} disabled={product.stock === 0} className="w-full sm:w-1/2">Add to cart</Button>

          <p className="whitespace-pre-line text-sm text-gray-600">{product.description}</p>
          <p className="text-sm text-gray-500">
            {product.category}{sellerName && ` · Sold by ${sellerName}`}
          </p>
        </div>
      </div>
<div className="mt-10 w-full">
<h2 className="text-2xl font-bold text-gray-800 mb-5"> Customer Reviews </h2>

{
reviewLoading ? (
<p>
Loading reviews...
</p>

) : reviews.length === 0 ? (

<p className="text-gray-500">
No reviews yet. Be the first one!
</p>

) : (

<div className="space-y-5">

{
reviews.map((review)=>(

<div
key={review._id}
className="bg-gray-50 rounded-xl p-5 border"
>

<div className="flex justify-between">

<div>

<h3 className="font-semibold">
{review.user.firstName} {review.user.lastName}
</h3>


<div className="text-yellow-400">
{"★".repeat(review.rating)}
{"☆".repeat(5-review.rating)}
</div>

</div>


<span className="text-sm text-gray-400">
{
new Date(review.createdAt)
.toLocaleDateString()
}
</span>

</div>


<p className="mt-3 text-gray-600">
{review.comment}
</p> 
</div> )) } 
</div>
) }
</div>
    </PageContainer>
  );
}

export default ProductDetails;