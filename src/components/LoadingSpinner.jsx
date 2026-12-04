/** 작은 회전 표시. 움직임 줄이기 설정이면 돌지 않는다 (motion-safe). 글자는 쓰는 곳에서 따로 둔다. */
export function Spinner({ className = 'size-[1em] border-2' }) {
  return (
    <span
      aria-hidden="true"
      data-spinner=""
      className={`inline-block shrink-0 rounded-full border-current border-t-transparent align-[-0.125em] motion-safe:animate-spin ${className}`}
    />
  );
}

/** 화면 조각을 불러오는 동안 가운데에 스피너만 보여 준다. 화면 읽기 프로그램에는 "불러오는 중"을 알린다. */
export function RouteLoading() {
  return (
    <div role="status" className="grid min-h-dvh place-items-center text-(color:--color-primary)">
      <Spinner className="size-6 border-[3px]" />
      <span className="sr-only">불러오는 중</span>
    </div>
  );
}
