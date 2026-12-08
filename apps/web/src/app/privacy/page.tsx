import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";
import { CONTACT_EMAIL, OPERATOR_NAME, PRIVACY_EFFECTIVE_DATE } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Privacy policy · CookRoots",
  description: "What CookRoots collects, why, who processes it, and how to delete your account.",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="font-serif text-2xl text-foreground">{title}</h2>
      <div className="mt-3 space-y-3 text-[15px] leading-7 text-muted-foreground">{children}</div>
    </section>
  );
}

function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

const mail = <a className="font-medium text-primary underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-5 py-12 sm:py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Legal</p>
        <h1 className="mt-2 font-serif text-4xl text-foreground">Privacy policy</h1>
        <p className="mt-3 text-sm text-muted-foreground">Effective {PRIVACY_EFFECTIVE_DATE}</p>

        <p className="mt-8 text-[15px] leading-7 text-muted-foreground">
          CookRoots is a community for sharing and preserving recipes, on the web and in our Android app. This policy
          explains what we collect, why, who helps us process it, and the choices you have. CookRoots is run by{" "}
          {OPERATOR_NAME}. Questions? Write to {mail}.
        </p>

        <Section title="What we collect">
          <p><strong className="text-foreground">Your account</strong></p>
          <List
            items={[
              "Your name and email address.",
              "A password, only if you set one, stored as a one-way hash. You can also sign in with one-time codes we email you; we store only a hash of each code, and it expires after 10 minutes.",
              "Optional profile details you add: photo, bio, location, website, Instagram handle and dietary preferences.",
            ]}
          />
          <p><strong className="text-foreground">What you create and do</strong></p>
          <List
            items={[
              "Recipes: titles, descriptions, ingredients, steps, tags, photos and whether each recipe is public or private.",
              "Comments, replies, ratings, likes, emoji reactions and “I made it” posts with their photos and notes.",
              "Saved recipes, collections, grocery lists and your notifications.",
            ]}
          />
          <p><strong className="text-foreground">Technical data</strong></p>
          <List
            items={[
              "A session record for each signed-in device, so you can stay signed in and we can end sessions when you sign out.",
              "On Android, a push-notification token for your device if you allow notifications.",
            ]}
          />
          <p><strong className="text-foreground">Voice recordings</strong></p>
          <p>
            If you record a recipe by voice, the recording is sent to our AI provider to be turned into text. We do not
            store the recording; only the text you choose to keep becomes part of your recipe.
          </p>
          <p><strong className="text-foreground">Stored only on your device</strong></p>
          <p>
            The app keeps your recently viewed recipes, your light or dark theme choice and a copy of the home feed on
            your phone so it opens quickly. These never leave your device.
          </p>
        </Section>

        <Section title="How we use it">
          <List
            items={[
              "To run CookRoots: your account, your recipes, saving, collections, grocery lists, cooking mode and community features.",
              "To sign you in securely and keep your account safe.",
              "To notify you when someone likes, comments on, rates or makes your recipe: inside the app, and as push notifications if you allow them.",
              "To send account emails: sign-in codes, email verification and password resets. We do not send marketing email.",
              "To power AI features you choose to use: shaping your notes or voice into a structured recipe, polishing steps, translating recipes and suggesting health labels.",
            ]}
          />
          <p>We do not sell your data, show ads, or use third-party analytics or advertising trackers.</p>
        </Section>

        <Section title="What others can see">
          <p>
            Public recipes, your name, profile photo, bio and the other profile details you add, and your comments,
            ratings and “I made it” posts are visible to other people. Recipes you mark private are visible only to you.
            Your email address is never shown publicly.
          </p>
        </Section>

        <Section title="Who processes data for us">
          <p>We use these service providers to run CookRoots. They process data only to provide their service to us:</p>
          <List
            items={[
              <><strong className="text-foreground">Google (Gemini API)</strong>: the recipe text and voice recordings you send to AI features.</>,
              <><strong className="text-foreground">Cloudinary</strong>: storing and delivering the photos you upload.</>,
              <><strong className="text-foreground">Vercel</strong>: hosting the website and our API.</>,
              <><strong className="text-foreground">Our database host</strong>: storing account and recipe data.</>,
              <><strong className="text-foreground">Expo and Google Firebase Cloud Messaging</strong>: delivering push notifications to Android devices.</>,
              <><strong className="text-foreground">Our email provider</strong>: sending sign-in codes and account emails.</>,
            ]}
          />
        </Section>

        <Section title="Permissions the app asks for">
          <List
            items={[
              "Microphone: only when you record a recipe by voice.",
              "Photos and camera: only when you add a photo to a recipe, your profile or an “I made it” post.",
              "Notifications: to show push notifications. You can turn them off at any time in your phone’s settings.",
            ]}
          />
        </Section>

        <Section title="How long we keep it">
          <p>
            We keep your data while your account exists. Sign-in codes expire after 10 minutes and password-reset links
            after 1 hour. When you delete your account, your data is removed as described below.
          </p>
        </Section>

        <Section title="Deleting your account">
          <p>
            You can delete your account at any time: in the app under Profile → Account → Delete account, or on the
            web at <Link className="font-medium text-primary underline" href="/delete-account">cookroots.vercel.app/delete-account</Link>.
            You can also email {mail} from the address on your account.
          </p>
          <p>
            Deleting your account immediately and permanently removes your profile, recipes and their photos,
            comments, replies, ratings, likes, reactions, “I made it” posts, saved recipes, collections, grocery lists,
            notifications, sessions and push tokens. Copies may remain in our providers’ backups for a limited time
            before they are overwritten.
          </p>
        </Section>

        <Section title="Your choices">
          <List
            items={[
              "Edit or remove your profile details and recipes at any time.",
              "Make a recipe private so only you can see it.",
              "Turn push notifications on or off.",
              <>Ask us for a copy of your data or to correct it by emailing {mail}.</>,
            ]}
          />
        </Section>

        <Section title="Security">
          <p>
            Connections to CookRoots are encrypted (HTTPS). Passwords and sign-in codes are stored only as hashes, and
            web sessions use secure, http-only cookies. No method of storage or transmission is perfectly secure, but we
            work to protect your data.
          </p>
        </Section>

        <Section title="Children">
          <p>CookRoots is not directed at children under 13, and we do not knowingly collect their data.</p>
        </Section>

        <Section title="Changes to this policy">
          <p>
            If we change this policy, we will update the date at the top of this page. For significant changes we will
            let you know in the app.
          </p>
        </Section>

        <Section title="Contact">
          <p>For any privacy question or request, email {mail}.</p>
        </Section>
      </main>
    </div>
  );
}
