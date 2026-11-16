: > results/q1_SN.txt; step q1-SN results/q1_SN.txt $P sn_wrap.py q1 SN
: > results/q_patch_SN.txt; step patch-SN results/q_patch_SN.txt $P q_e21.py SN SN21
: > results/sn_compare.txt; step compare results/sn_compare.txt $P sn_compare.py
: > results/q3_SN.txt; step q3-SN results/q3_SN.txt $P sn_wrap.py q3 SN
: > results/q3_SN21.txt; PRICE_SHIFT=21 step q3-SN21 results/q3_SN21.txt $P sn_wrap.py q3 SN21
