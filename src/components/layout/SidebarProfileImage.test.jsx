import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import sidebarProfile from '@/assets/figma-icons/sidebar-profile.png';
import SidebarProfileImage from './SidebarProfileImage';
import { profileImageSource } from './profileImageSource';

const url =
  'https://bucket.s3.ap-northeast-2.amazonaws.com/prd/profiles/profile-01.png?X-Amz-Signature=a';

describe('sidebar profile image', () => {
  it('shows the member image from /auth/me', () => {
    expect(renderToStaticMarkup(<SidebarProfileImage src={url} />)).toContain(
      'src="' + url.replaceAll('&', '&amp;') + '"',
    );
  });

  it.each([null, undefined, ''])('falls back to the default image when the URL is %s', (src) => {
    expect(renderToStaticMarkup(<SidebarProfileImage src={src} />)).toContain(
      'src="' + sidebarProfile + '"',
    );
  });

  it('falls back after the image fails to load and retries a new URL', () => {
    expect(profileImageSource(url, url)).toBe(sidebarProfile);
    expect(profileImageSource(url + 'b', url)).toBe(url + 'b');
  });
});
