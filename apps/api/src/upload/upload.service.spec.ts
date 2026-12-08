import { cloudinaryPublicId } from './upload.service';

describe('cloudinaryPublicId', () => {
  it('reads the public id from upload URLs', () => {
    expect(
      cloudinaryPublicId(
        'https://res.cloudinary.com/demo/image/upload/v1712345/cookroots/abc123.jpg',
      ),
    ).toBe('cookroots/abc123');
    expect(
      cloudinaryPublicId(
        'https://res.cloudinary.com/demo/image/upload/cookroots/abc123.webp',
      ),
    ).toBe('cookroots/abc123');
  });

  it('ignores transformation segments', () => {
    expect(
      cloudinaryPublicId(
        'https://res.cloudinary.com/demo/image/upload/c_fill,w_480,h_360,f_auto,q_auto/v1712/cookroots/abc.png',
      ),
    ).toBe('cookroots/abc');
  });

  it('returns null for other hosts', () => {
    expect(cloudinaryPublicId('https://example.com/photo.jpg')).toBeNull();
  });
});
