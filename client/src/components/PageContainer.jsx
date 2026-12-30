function PageContainer({ className = "", children }) {
  return <div className={`mx-auto w-full max-w-7xl px-4 py-8 ${className}`}>{children}</div>;
}

export default PageContainer;
