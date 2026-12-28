export const SITE = {
  name: 'Soteria Life Center',
  url: 'https://soterialc.org',
  phone: '(757) 356-9727',
  phoneHref: 'tel:+17573569727',
  fax: '(757) 356-0457',
  email: 'info@soterialc.org',
  youtube: 'https://www.youtube.com/channel/UC2x13yT8SBiDQ5v-JX4d5pQ/',
  books: 'https://www.pandbsuccess.com/',
  directions:
    'https://www.google.com/maps/place/936+S+Church+St,+Smithfield,+VA+23430/@36.9766174,-76.6149181,17z/data=!3m1!4b1!4m6!3m5!1s0x89b07191624a4f85:0xa15f41afd2b61b46!8m2!3d36.9766174!4d-76.6123432!16s%2Fg%2F11bw4bwqnw?entry=ttu',
  gideonPage: '/gideons-army-renovation-rebuilding-project-2025/',
  gideonDonate: 'https://giving.myamplify.io/App/Form/41f72abf-1a7f-45f9-ab0c-51fca91f075d',
  giveOnline: 'https://giving.myamplify.io/App/Form/94152936-e200-46c5-a401-192ca204bc76',
};

/** Cloudflare Turnstile widget site key. Empty = off (review); set at go-live. */
export const TURNSTILE_SITEKEY = '0x4AAAAAAHF0MXjJcHuFYNFO';

export const NAV = [
  { label: 'Home', href: '/' },
  {
    label: 'About',
    children: [
      { label: 'About SLC', href: '/about-soteria-life-center/' },
      { label: 'Our Pastors', href: '/#slc-pastors' },
      { label: 'What To Expect', href: '/what-to-expect/' },
      { label: 'Contact Us', href: '/contact-us/' },
    ],
  },
  { label: 'Salvation', href: '/salvation/' },
  {
    label: 'Giving',
    children: [
      { label: 'Donate', href: '/donate/' },
      { label: 'Gideon Project', href: SITE.gideonPage },
    ],
  },
  { label: 'Books', href: SITE.books },
  { label: 'Contact Us', href: '/contact-us/' },
];
