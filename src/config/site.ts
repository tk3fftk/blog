export interface SiteConfig {
  siteTitle: string;
  siteDescription: string;
  author: {
    name: string;
    handle: string;
    bio: string;
    avatarSrc: string;
  };
  socialLinks: {
    twitter?: string;
    github?: string;
    website?: string;
    github_repo?: string;
  };
}

export const siteConfig: SiteConfig = {
  siteTitle: 'tk3fftk.dev',
  siteDescription: 'Activities, External Articles & Slides by Hiroki Takatsuka',
  author: {
    name: 'Hiroki Takatsuka',
    handle: 'tk3fftk',
    bio: 'SREをやっています🐈 ときどきセキュリティの帽子も被ります🐈‍⬛ 写真の猫はアルくんといいます。かわいいですね。',
    avatarSrc: '/avatar.jpg',
  },
  socialLinks: {
    twitter: 'https://x.com/tk3fftk',
    github: 'https://github.com/tk3fftk',
    website: 'https://tk3fftk.dev',
    github_repo: 'https://github.com/tk3fftk/blog',
  },
};

export const diaryFeed = {
  title: `Diary | ${siteConfig.siteTitle}`,
  path: '/diary/rss.xml',
};
