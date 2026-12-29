# Vera

**V**iews of **E**pigenetic indices through **R**eported **A**ssociations

Vera shows which traits have been reported for the CpGs of epigenetic clocks and other epigenetic indices. Each index has an interactive spider plot with 32 traits, its paper, its number of CpGs and the three indices with the most similar profile.

Website: https://qiaowu0831.github.io/vera/

## Which indices are included

An index is included when it was trained on an outcome and at least ten of its CpGs have been reported in the studies used here. The weights are public for all indices except BetaClockQW, a new clock that is not published yet. Scores that only average CpGs or reuse weights from an epigenome-wide association study (EWAS) are not included.

Indices can be filtered by category, by what they were trained on, and by tissue. The category "Epigenetic clocks" covers indices built to measure biological age or the pace of aging, including clocks trained on chronological age.

Each index has the name used by the authors who developed it. If their paper gives no name, the name is the most common one in the papers that cite it.

## How the plots are made

* **Associations.** EWAS Atlas (Li et al., 2019, https://doi.org/10.1093/nar/gky1027; Xiong et al., 2022, https://doi.org/10.1093/nar/gkab972), downloaded on 27 December 2026. Studies in blood with at least 100 people and associations with p < 1e-7: 769 studies, 445 publications, 66,073 CpGs.
* **Traits.** Similar trait names are grouped. A trait is included with at least ten CpGs and two publications. Age, sex and ancestry are left out. This gives 32 traits.
* **Test.** One-sided exact hypergeometric test for each index and trait. The comparison group is all reported CpGs that the index could have selected, given the array it was trained on. Benjamini-Hochberg correction for the 32 traits of each index. An enriched trait has at least two CpGs and a corrected p < .05.
* **Large indices.** For indices with more than 5,000 CpGs, the 2,000 CpGs with the largest weights are used.
* **Distance from the centre.** The mid-p value on a z scale, from -3 in the centre to 10 at the outer ring. Values below -1.645 are drawn at -1.645, and values above 10 at 10.
* **Order.** The same in every plot: clockwise from the top, by the number of CpGs reported for the trait, largest first. The order does not depend on the results.
* **Names.** All traits above chance (z > 0) are named. Bold: enriched after correction. Regular: p < .05 before correction. Grey: above chance, but not significant.
* **Similarity.** Pearson correlation of the 32 z values of two indices.

## What the plots do not show

They do not show what causes what, or how well an index predicts a trait. The direction and size of the weights are not used, one CpG can count for several traits, and some traits rest on few or small studies. All studies are in blood, so results for indices from other tissues need more care.

## Files

| File | Content |
|---|---|
| `index.html`, `style.css`, `app.js` | The page. No build step and no external libraries. |
| `data.js` | Results and paper details for each index. No weights and no CpG lists. |
| `logo/` | Icon |

Copyright 2026, Qiao Wu, who created and maintains Vera.
