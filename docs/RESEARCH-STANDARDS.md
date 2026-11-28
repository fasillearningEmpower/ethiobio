# Research standards (as implemented)

## Verification labels
| Label | Rule in code |
|---|---|
| **Verified** | The Wikidata statement carries an external reference URL (P854), which is stored as its own source and rated for credibility. |
| **Reported** | Stated by Wikidata, and possibly also by Wikipedia. Wikipedia and Wikidata are not independent of each other, so this is never upgraded to Verified on that basis alone. |
| **Unconfirmed** | Web leads and manually added evidence, until an editor reviews it. |
| **Disputed** | A single-valued fact (birth date or place, death date or place) has two or more different values and none is marked preferred. |
| **Unavailable** | A key fact (birth date, birthplace, occupation, education) has no source. |

Editors can change any label in `/admin` through the API. Every label change is a claim-level edit.

## Credibility of sources
High: government, academic, international bodies, established news and reference works (see `credibility.ts`). Medium: community-edited or general sites. Low: social media and self-published platforms.

## Privacy rules
- **Never extracted:** religion, ethnicity, health, sexual orientation, addresses, phone numbers or emails (the Wikidata properties are simply not read).
- **Relationships** are shown only when recorded in Wikidata *and* the relative has their own Wikidata record.
- **People who aren't public figures** get a private research file, which is never published, listed in the sitemap or indexed. Every item in it stays Unconfirmed.
- Correction, removal and claim requests are available on every profile.

## Ethiopian names
Matching folds transliteration variants (vowels, doubled letters, gh/g, ts/s, ph/f), compares consonant skeletons (Gebrselassie = Gebreselassie), ignores word order, sets English and Amharic titles aside (Dr, Ato, W/ro, Pastor, ዶ/ር, አቶ, ፓስተር…), and searches Amharic script directly. When two or more documented Ethiopians match strongly, the search warns and never merges them.
