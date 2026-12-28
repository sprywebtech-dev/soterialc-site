import type { ImageMetadata } from 'astro';
import grieve from '../assets/images/books/how-to-grieve.png';
import depression from '../assets/images/books/depression-exposed.png';
import personal from '../assets/images/books/personal-mastery.png';
import self from '../assets/images/books/self-mastery.png';
import unveiling from '../assets/images/books/unveiling-your-divine-destiny.jpg';

export interface Book {
  title: string;
  /** Shown under the title; a link when `subtitleLink` is set. */
  subtitle: string;
  subtitleLink?: boolean;
  text: string;
  cover: ImageMetadata;
  alt: string;
}

export const BOOKS: Book[] = [
  {
    title: 'HOW TO GRIEVE AND LET GO WITH DIGNITY',
    subtitle: 'An Innovative Solution',
    text: 'The bite of loss can leave its mark on you and everyone around you. If allowed, it has the power to mark you so deeply that your heart can feel severed forever. However, God desires to comfort those who mourn. The challenge is many don’t know where to begin to put the pieces of life back together again or to accept permission to “live and love again.” In this book you will obtain the tools you need to process through great emotional distress whether through the death of a loved one or divorce or other abandonment concerns; and also, to obtain power, energy, and restoration. Yes, you, too, can live and love again.',
    cover: grieve,
    alt: 'How To Grieve Book',
  },
  {
    title: 'DEPRESSION EXPOSED',
    subtitle: 'A Spiritual Enlightenment on a Dark Subject',
    text: 'Don’t be fooled by thinking you can manage depression or that managing it is good enough! No, you must annihilate depression if you want to be delivered once and for all from this recurring oppressive spirit that is keeping you from enjoying a good life. Everything necessary to rule and reign in life has already been made available to believers. The problem is ignorance of the plan of God for your life and Satan’s strategies for thwarting God’s plan. In this book, Dr. Belinda Moss shares with you her grueling battle with depression with three suicide attempts, one with a .357 magnum that misfired and how she permanently conquered depression and suicide ideation. She will equip you with everything you need to know to annihilate depression ONCE AND FOR ALL.',
    cover: depression,
    alt: 'Depression Exposed',
  },
  {
    title: 'PERSONAL MASTERY',
    subtitle: 'The Believer’s Roadmap to Destiny',
    text: 'Many people have high IQs but a much lower EQ, leaving them prey for emotional breakdowns and a life unfulfilled. This book will help you learn how to navigate through life victoriously, utilizing the wisdom of God and His plan for your life. Equally important, Personal Mastery will teach you how to proof your heart, emotions and thinking powers so that you can keep yourself empowered during times of adversity, master the art of fulfillment and revolutionize your life. Ultimately, this book will transform you into someone bigger than your fears and greater than your past and help you achieve the life in which you dared to dream.',
    cover: personal,
    alt: 'Personal Mastery',
  },
  {
    title: 'Self Mastery',
    subtitle: 'The Lost Key to Living an Overcoming and Fulfilling Life',
    text: 'In this secular version of Personal Mastery, the Believer’s Roadmap to Destiny, Dr. Moss presents similar information for use by those who have not yet made a decision that Christ is all they need. She craftily shares wisdom from above, without scripture context, to answer the fundamental question why some people pilot their lives with great resilience, while others are derailed by suicide or other debilitating thoughts and behavior. She purports it’s because success is not based on the things that you do; it is based on your state of being. In this book you will learn how to navigate your life with such accuracy that you will no longer zigzag through life but follow a course that will guide you straight to your destiny.',
    cover: self,
    alt: 'Self Mastery',
  },
  {
    title: 'UNVEILING YOUR DIVINE DESTINY',
    subtitle: 'Order Your Copy Now!',
    subtitleLink: true,
    text: 'Everyone has a desire to succeed. However, the true meaning of success has been misunderstood and must be redefined. Success is not accumulating a lot of money; not having a big house; having a lot of friends, or having many plaques on the wall. Rather, success is you discovering your purpose and then completing it before you die. In other words, success must be measured by why you were created and how well you fulfilled that purpose. Whatever you were born to do and be is in you now and the success of your life is you becoming all that is trapped inside of you. In this book, Dr. Moss reveals that you have been loaded with gifts that are as unique as your fingerprint—eradicating the need to copy anyone. Those gifts are so powerful and so intentional, they will allow you to demonstrate extraordinary deeds; notable or extraordinary accomplishments that announce themselves and allow you to change your families, communities, and ultimately your nation.',
    cover: unveiling,
    alt: 'Unveiling Your Divine Destiny',
  },
];
