import { useEffect, useRef, useState } from "react";
import { GoogleLogin } from "@react-oauth/google";

// Google only accepts a pixel width (400 at most), so measure the form and match it.
export default function GoogleButton(props) {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.min(400, Math.floor(entry.contentRect.width))));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="flex min-h-10 w-full justify-center">
      {width > 0 && <GoogleLogin {...props} width={width} />}
    </div>
  );
}
