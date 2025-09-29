const Loader = () => {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="relative w-20 h-20 animate-spin">
        {/* Dot 1 */}
        <div className="absolute top-0 left-1/2 w-3 h-3 bg-white rounded-full -translate-x-1/2"></div>
        {/* Dot 2 */}
        <div className="absolute right-0 top-1/2 w-3 h-3 bg-white rounded-full -translate-y-1/2"></div>
        {/* Dot 3 */}
        <div className="absolute bottom-0 left-1/2 w-3 h-3 bg-white rounded-full -translate-x-1/2"></div>
        {/* Dot 4 */}
        <div className="absolute left-0 top-1/2 w-3 h-3 bg-white rounded-full -translate-y-1/2"></div>
      </div>
    </div>
  );
};

export default Loader;
