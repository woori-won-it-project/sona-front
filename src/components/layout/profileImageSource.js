import sidebarProfile from '@/assets/figma-icons/sidebar-profile.png';

export const defaultProfileImage = sidebarProfile;

/** 보여 줄 이미지: URL 이 없거나 이미 불러오기에 실패한 URL 이면 기본 이미지 */
export function profileImageSource(src, failedSrc) {
  return src && src !== failedSrc ? src : defaultProfileImage;
}
