import { useState } from 'react';
import { defaultProfileImage, profileImageSource } from './profileImageSource';

/** 회원 프로필 이미지. URL 이 없거나 불러오지 못하면(만료·없는 파일 등) 기본 이미지로 바꾼다. */
export default function SidebarProfileImage({ src }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const shown = profileImageSource(src, failedSrc);
  return (
    <img
      src={shown}
      alt=""
      width={50}
      height={50}
      onError={shown === defaultProfileImage ? undefined : () => setFailedSrc(shown)}
    />
  );
}
