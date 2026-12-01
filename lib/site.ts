/* ONE place for every contact detail, link and launch setting.
   Change a value here and it updates the page, the SEO tags and the structured data. */
export const site = {
  name: "TEMVÉRA",
  url: "https://temvera.shop",

  /* Launch: 12 noon Lagos time (UTC+1) on Saturday 9 January 2027 */
  launchISO: "2027-01-09T12:00:00+01:00",
  launchLabel: "12 noon, Saturday 9 January 2027",

  whatsapp: "2347057947137", // international format, no + or spaces
  whatsappDisplay: "0705 794 7137",
  whatsappMessage: "Hello TEMVÉRA, please tell me when you launch.",
  email: "info@temvera.shop",
  supportEmail: "support@temvera.shop",
  instagram: "temveraofficial",

  categoriesLine: "Fragrances, fashion, jewellery, bags, beauty and lifestyle",
  title: "TEMVÉRA | Fragrances, Fashion, Jewellery and Beauty in Nigeria",
  description:
    "TEMVÉRA opens on 9 January 2027. Shop fragrances, fashion, jewellery, bags, footwear, beauty and lifestyle essentials in one place, delivered across Nigeria.",
} as const;
