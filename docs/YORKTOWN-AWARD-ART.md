# Yorktown award artwork

Created two matching original SVG illustrations from the supplied award reference photographs: the Yorktown Tumbler (bourbon glass, black stepped pedestal and silver nameplates) and the Swill Award (silver laurel medal with red, white and blue lanyard). No people or photographic backgrounds are included.

Each award has a compact 96×112 SVG and a detailed 320×400 SVG, both with full lettering inside the artwork and a transparent background. PNG exports are 384×448 and 1600×2000 respectively. The SVGs remain sharp at arbitrary display sizes.

`lib/award-art.ts` binds these assets to the existing Yorktown Bourbon Night series identity. Other series, standalone events and Pepsi Miss keep their existing graphics. Mixed-series award totals use a generic icon. No event records, awards, scoring, user access or database schema are changed.

The larger versions appear in series honors, the trophy cabinet, reveal cards and recap emails. Compact badges remain available for tighter rows. Adjacent duplicate award-name labels are omitted for the custom artwork, while participant names, bottles, years, counts and results remain visible. Images retain descriptive accessible names.

Website and backend asset mappings and recap rendering are kept identical. The public PNGs are published before the email backend references them. No emails are sent by the release.
