# Coastal Sanctuary • art direction and scale

The master aerial shows a warm horizon at frame right. The gate axis bisects a level basin. The silhouette reads in three planes, the south lookout and striped market awning below the camera, the tiled court framed by buildings, then the gate and eastern brass orrery above the sea stacks. The eye-level images show a rose sky behind a cobalt canopy, a hard cyan fork and paper lights reflected in broken wet patches. Preserve the view corridor to the portal from the southern quay. Give the skyline room above the finial. Use the same meshes and physical animation clock throughout the camera move.

## Evidence

All eleven supplied PNGs and all six clips were examined, including 36 one-second samples across the four 4.032 s architectural clips and two 10.027 s character clips. The four e6cb plates cover the gate, observatory, pavilion/forge and café/pergola/garden. 9702 is the gold street view. 7f03 with suffix (1) is the only aerial and is twilight despite its local comparison alias 01_master_day. 7f03 without suffix is the lower promenade. ff3b (1) and ff3b are the system and graphics plates. The d3e6 blonde sheet supersedes the 1b1e brunette exploration. Both turntable clips inform the bow orbit. There is no separate supplied character panel or Gus turnaround in the 17 files. Use the earlier local Gus portrait and the new brief for his silhouette. Private file hashes stay with the originals. No live scene samples these sources.

## Metric construction

All elevations use the plaza as 0. One metre is one unit. North is −Z. Plan positions and unspecified radii are design decisions in hub_layout.json. Never stretch a single view to make perspective match.

| Element | Locked envelope and rhythm | Shape and movement |
| --- | --- | --- |
| Rift | 18.5 m crown, 12.4 m drum diameter at 5.2 m, 7.5 m clear stairs at 32° | Split concentric travertine, 14° inclination, two opposing astronomical hoops around a vortex, five double-ended crystals. Twin falls land outside the dry stair path. |
| Observatory | 34.5 m tip, dome spring 22.8 m, terrace 14.2 m, 12 columns every 30° | Open arcade, fluted lower order, narrow glazing and ribbed hemisphere. Brass globes turn independently. Two telescopes and a switchback climb. |
| Armory | 1.2 and 6.2 m floors, 12.5 m ridge | Recessed arched threshold, indigo pendants, continuous cornice, bronze curtain wall, relief pediment and side stair. |
| Ruins | 11.2 × 5.4 m | Three open bays, broken carved fascia, ivy, low stone seats and levitating cyan spindle on a plinth. |
| Forge | 5.5 m vault, 7.4 m chimney, 2.8 m awnings | Exposed furnace behind a curved multipart glazed roof. Alternate shelf, cask and crate silhouettes. |
| Café | 14.2 m frontage, decks 0 and 3.5 m, shade roof 7 m | Slatted cedar, knee braces into rock, open stairs, rails and canvas parasols. |
| Lookout | 12.5 m mouth, R 6.2 m, 4.8 m crest | Masonry corbels carry the semicircle. Radial slats, vines, carved rail, curved seaward seat. |
| Court | 8.3 m water radius, 3.1 m medallion, 14.8 m promenade | Brass rings, diagonal stepping paths and recessed timber seating between raised planters. |

## Material and light targets

| Material | Linear roughness | Metalness |
| --- | --- | --- |
| Dry travertine and chipped lime | 0.61–0.89 | 0 |
| Damp grout and wet-edge stone | 0.17–0.46 | 0 |
| Brass, steel and bronze | 0.22–0.48 | 0.72–0.98 |
| Lacquered cedar | 0.41–0.68 | 0 |
| Silk and matte leather | 0.38–0.86 | 0 |
| Water and dome glass | 0.035–0.16 | 0 |

Keep diffuse colour free of lighting. Use cut seams with fwidth antialiasing, dual-frequency grain, wet perimeter and independent specular. A reflected perspective camera handles the court and rain. Separate static direct and multi-bounce atlases from the trilinear probe volume. Only luminous elements cross the bloom knee. Check shafts against the balustrade, contact at feet and stair nosings at eye level.

Twilight starts near 18.5 h, cobalt zenith #101d50, peach #ffa06e to the west of the image axis, warm #ffbe6b practicals and a cold directional fill. Golden hour near 16.5 h raises the warm key to 22° and softens cloud edges. Preserve a blue shadow floor under both rigs. Target a hanging light every 2–3 m on sagging cables, clusters of three to six props per occupied counter, asymmetric blossom accents and green groundcover at joints. Keep a 2 m clear route.

## Character, camera and interface

Gus carries a dark high ponytail, wind-led red scarf, asymmetrical steel shoulder and rune blade. Roxie uses blonde swept layers and half-bun, white bow, cropped ivory jacket, navy shorts, gold piping, tall boots and a suspended bow mechanism. Use skeleton deformation, blinks, ~3 s breath, delayed scarf and ribbon motion. Target walking 2.4 m/s, running 5.2 m/s, a short sprint and collision-resolved foot height. Gate rotation ±0.13 rad/s, waypoint hover ±0.1 m. Frame opening beats at 0, 7, 14 and 20 s. Camera movement must have continuous tangents and a settled final pose.

Preserve the midnight translucent field, filigree, gold hairlines and cut-diamond rhythm of the two interface plates. Anchor the active rig in the negative space at right. A small active selection and clearly visible focus precede any decoration. Currency and progression read from the save. Unavailable stats stay absent. No invented character attributes.
