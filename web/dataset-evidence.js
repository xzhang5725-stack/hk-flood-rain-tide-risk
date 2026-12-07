/* 数据交付包 v10.3 真实统计 · 由 delivery_v10_20261027.zip 提取，勿手改 */
const EVIDENCE = {
  "meta": {
    "version": "v10.3",
    "date": "2026-10-27",
    "window": "2018-01-01 ~ 2026-09-30",
    "n_days": 3195,
    "n_rows": 2905896,
    "n_cols": 109,
    "n_grids": 5517,
    "n_pos": 196693,
    "n_event_days": 56,
    "n_red_days": 42,
    "n_black_days": 14
  },
  "audit": {
    "total": 53,
    "passed": 53,
    "blocks": [
      {
        "name": "A",
        "pass": 12,
        "total": 12
      },
      {
        "name": "B",
        "pass": 4,
        "total": 4
      },
      {
        "name": "C",
        "pass": 3,
        "total": 3
      },
      {
        "name": "D",
        "pass": 5,
        "total": 5
      },
      {
        "name": "E",
        "pass": 7,
        "total": 7
      },
      {
        "name": "F",
        "pass": 5,
        "total": 5
      },
      {
        "name": "G",
        "pass": 6,
        "total": 6
      },
      {
        "name": "H",
        "pass": 4,
        "total": 4
      },
      {
        "name": "I",
        "pass": 6,
        "total": 6
      },
      {
        "name": "J",
        "pass": 1,
        "total": 1
      }
    ],
    "warnings": {
      "n": 559,
      "by_colour": {
        "Amber": 445,
        "Red": 95,
        "Black": 19
      }
    }
  },
  "labels": {
    "role_dist": {
      "B_nonevent": 1003872,
      "A_event": 880320,
      "B_event": 706944,
      "A_nonevent": 314508,
      "golden_valid": 252
    },
    "split_dist": {
      "test": 1496340,
      "train": 1408620,
      "golden_eval": 936
    },
    "layer_dist": {
      "L1_weak_supervision": 2904960,
      "L2_golden": 936
    },
    "flooded_day_pos": 880668,
    "flooded_2h_pos": 196693,
    "flooded_2h_peak_pos": 73389,
    "pos_rate": 0.06769,
    "golden_rows": 936,
    "golden_overrides_rows": 348,
    "attrib_conf": {
      "high": 56,
      "medium": 202,
      "low": 2937
    },
    "event_warn_dist": {
      "2": 42,
      "3": 14
    },
    "golden_pairs": 78,
    "golden_places": 28,
    "golden_max_km": 0.8
  },
  "split_pos": [
    {
      "split": "train",
      "pos": 69220,
      "n": 1408620,
      "rate": 4.91
    },
    {
      "split": "golden_eval",
      "pos": 459,
      "n": 936,
      "rate": 49.04
    },
    {
      "split": "test",
      "pos": 127014,
      "n": 1496340,
      "rate": 8.49
    }
  ],
  "golden_events_qc": [
    {
      "date": "2018-09-16",
      "pos": 275,
      "n": 660,
      "rate": 41.7
    },
    {
      "date": "2023-09-08",
      "pos": 184,
      "n": 276,
      "rate": 66.7
    }
  ],
  "tide": {
    "rmse": 0.0985,
    "bias": 0.0073,
    "n_measured": 209172,
    "stations": [
      {
        "code": "CCH",
        "n": 40031,
        "rmse": 0.0936,
        "bias": 0.005
      },
      {
        "code": "KCT",
        "n": 41490,
        "rmse": 0.0929,
        "bias": 0.0071
      },
      {
        "code": "KLW",
        "n": 40510,
        "rmse": 0.0999,
        "bias": 0.0062
      },
      {
        "code": "MWC",
        "n": 40080,
        "rmse": 0.0899,
        "bias": 0.0052
      },
      {
        "code": "QUB",
        "n": 41549,
        "rmse": 0.1014,
        "bias": 0.0077
      },
      {
        "code": "SPW",
        "n": 41532,
        "rmse": 0.0936,
        "bias": 0.0066
      },
      {
        "code": "TAO",
        "n": 40706,
        "rmse": 0.0802,
        "bias": 0.0048
      },
      {
        "code": "TBT",
        "n": 41473,
        "rmse": 0.1154,
        "bias": 0.0056
      },
      {
        "code": "TMW",
        "n": 41512,
        "rmse": 0.0982,
        "bias": 0.0076
      },
      {
        "code": "TPK",
        "n": 41361,
        "rmse": 0.1199,
        "bias": 0.0073
      },
      {
        "code": "WAG",
        "n": 7806,
        "rmse": 0.1309,
        "bias": 0.0554
      }
    ]
  },
  "terrain": {
    "elev_hist": [
      {
        "bin": "0-5",
        "n": 921
      },
      {
        "bin": "5-10",
        "n": 450
      },
      {
        "bin": "10-20",
        "n": 610
      },
      {
        "bin": "20-50",
        "n": 824
      },
      {
        "bin": "50-100",
        "n": 711
      },
      {
        "bin": "100-200",
        "n": 933
      },
      {
        "bin": "200-400",
        "n": 855
      },
      {
        "bin": "400+",
        "n": 213
      }
    ],
    "elev_median": 47.3,
    "elev_max": 887.6,
    "slope_mean": 6.61,
    "pop_total": 7491238,
    "pop_median": 55.6
  },
  "aclass": {
    "n": 1310,
    "n_provisional": 849,
    "agreement": 91.6,
    "breakdown": [
      {
        "name": "blackspot1500",
        "n": 108
      },
      {
        "name": "lowlying1000",
        "n": 284
      },
      {
        "name": "lowcoastal",
        "n": 838
      },
      {
        "name": "hydrolowland",
        "n": 362
      }
    ],
    "lowland_n": 3434,
    "coastal_n": 837
  },
  "landcover": [
    {
      "name": "林地",
      "pct": 58.17
    },
    {
      "name": "水体",
      "pct": 20.82
    },
    {
      "name": "建成区",
      "pct": 14.12
    },
    {
      "name": "草地",
      "pct": 4.73
    },
    {
      "name": "裸地",
      "pct": 1.38
    },
    {
      "name": "耕地",
      "pct": 0.52
    },
    {
      "name": "红树林",
      "pct": 0.24
    }
  ],
  "dsd": {
    "pumps": 37,
    "outfalls": 1142,
    "blackspots": 4,
    "coastal_lowlying": 26,
    "flood_prone_flag_n": 3,
    "coastal_lowlying_flag_n": 12,
    "dist_to_pump_median": 5515.3
  },
  "hydro": {
    "source_rows": 1107,
    "matched": 1107,
    "cells_with_hand": 5030,
    "lowland_hydro1km_n": 1962
  },
  "stpu_map": {
    "n_stpu": 211,
    "n_primary": 207,
    "match_dist": {
      "pip": 4334,
      "area_max": 1183
    },
    "overlap_rows": 7703,
    "r": 0.929,
    "worldpop": 7491238.399999999,
    "census": 7380883.0
  },
  "svi_hist": [
    {
      "bin": "-1.8~-1.0",
      "n": 1058
    },
    {
      "bin": "-1.0~-0.1",
      "n": 2149
    },
    {
      "bin": "-0.1~0.7",
      "n": 2185
    },
    {
      "bin": "0.7~1.6",
      "n": 107
    },
    {
      "bin": "1.6~2.5",
      "n": 15
    },
    {
      "bin": "2.5~3.3",
      "n": 0
    },
    {
      "bin": "3.3~4.2",
      "n": 0
    },
    {
      "bin": "4.2~5.1",
      "n": 0
    },
    {
      "bin": "5.1~5.9",
      "n": 3
    }
  ],
  "stpu_stats": {
    "aged65": 15.2,
    "income_median": 32780,
    "exposure_median": 8892
  },
  "era5": {
    "max": [
      {
        "name": "rain_slot_2h",
        "v": 42.17
      },
      {
        "name": "rain_prev3h",
        "v": 61.36
      },
      {
        "name": "rain_prev6h",
        "v": 112.43
      },
      {
        "name": "rain_prev12h",
        "v": 196.64
      },
      {
        "name": "rain_prev24h",
        "v": 287.26
      },
      {
        "name": "rain_prev48h",
        "v": 354.8
      },
      {
        "name": "rain_max1h_prev6h",
        "v": 21.95
      },
      {
        "name": "rain_max1h_prev24h",
        "v": 22.01
      },
      {
        "name": "api72",
        "v": 381.59
      }
    ],
    "nan_frac": {
      "era5_rain_slot_2h_mm": 0.0,
      "era5_rain_prev3h_mm": 0.0,
      "era5_rain_prev6h_mm": 0.0,
      "era5_rain_prev12h_mm": 0.0,
      "era5_rain_prev24h_mm": 0.0,
      "era5_rain_prev48h_mm": 0.0,
      "era5_rain_max1h_prev6h_mm": 0.0,
      "era5_rain_max1h_prev24h_mm": 0.0,
      "era5_api72_mm": 0.0
    },
    "spot_check": {
      "date": "2022-05-02",
      "era5_grid_mean_2h_vs_power": [
        8.245,
        5.946,
        3.604,
        2.641,
        1.655,
        0.843,
        1.333,
        0.898,
        0.053,
        0.013,
        0.0,
        0.0
      ],
      "power_2h": [
        5.9,
        4.05,
        2.22,
        3.23,
        5.15,
        4.79,
        3.39,
        2.33,
        1.53,
        1.41,
        1.55,
        1.84
      ],
      "note": "ERA5 为 5517 格均值，POWER 为 0.5° 单序列；量级应相近"
    }
  },
  "diag_days": [
    {
      "date": "2024-02-24",
      "cat": "正常天气（ERA5 格均 0.3mm / POWER 0.1mm，全日无警告）",
      "era5": [
        0.024,
        0.016,
        0.011,
        0.027,
        0.054,
        0.015,
        0.003,
        0.009,
        0.001,
        0.001,
        0.0,
        0.0
      ],
      "power": [
        0.0,
        0.01,
        0.02,
        0.02,
        0.0,
        0.0,
        0.0,
        0.0,
        0.0,
        0.0,
        0.0,
        0.0
      ],
      "a_total": 1310,
      "a_sample": 10
    },
    {
      "date": "2024-07-28",
      "cat": "普通降雨（ERA5 格均 29.6mm / POWER 34.0mm，全日无警告）",
      "era5": [
        3.209,
        3.636,
        1.324,
        2.387,
        2.178,
        3.702,
        1.325,
        4.959,
        1.017,
        0.418,
        0.614,
        0.886
      ],
      "power": [
        2.07,
        1.82,
        1.37,
        1.34,
        1.34,
        1.58,
        3.44,
        5.17,
        4.9,
        4.7,
        3.52,
        2.7
      ],
      "a_total": 1310,
      "a_sample": 5
    },
    {
      "date": "2019-08-01",
      "cat": "强降雨无已知水浸记录（ERA5 92.0mm / POWER 103.6mm，训练期）",
      "era5": [
        2.364,
        2.848,
        2.088,
        2.395,
        1.262,
        1.772,
        6.048,
        1.602,
        0.472,
        0.285,
        0.13,
        0.347
      ],
      "power": [
        4.96,
        3.28,
        10.56,
        16.8,
        6.77,
        4.54,
        3.73,
        3.25,
        2.34,
        23.97,
        20.29,
        3.08
      ],
      "a_total": 1310,
      "a_sample": 8
    },
    {
      "date": "2026-07-26",
      "cat": "强降雨无已知水浸记录（ERA5 81.4mm / POWER 97.0mm，测试期）",
      "era5": [
        8.462,
        3.962,
        2.927,
        2.903,
        2.817,
        1.702,
        0.863,
        1.28,
        0.879,
        0.068,
        0.001,
        0.045
      ],
      "power": [
        1.16,
        4.88,
        5.38,
        7.06,
        4.24,
        5.55,
        8.02,
        13.8,
        20.35,
        17.47,
        6.5,
        2.6
      ],
      "a_total": 1310,
      "a_sample": 11
    }
  ],
  "sampling": {
    "n_grid_days": 242158,
    "B_event_per_day": [
      1052,
      1052
    ],
    "nonevent_cells_per_day": 35,
    "golden_upgrade": 57,
    "golden_new": 21
  },
  "golden_places": [
    {
      "date": "2018-09-16",
      "place": "元朗 Yuen Long",
      "n": 3,
      "dist": 0.204
    },
    {
      "date": "2018-09-16",
      "place": "坪洲 Peng Chau",
      "n": 3,
      "dist": 0.236
    },
    {
      "date": "2018-09-16",
      "place": "城门河 Shing Mun River",
      "n": 3,
      "dist": 0.209
    },
    {
      "date": "2018-09-16",
      "place": "大埔 Tai Po",
      "n": 3,
      "dist": 0.232
    },
    {
      "date": "2018-09-16",
      "place": "大澳 Tai O",
      "n": 3,
      "dist": 0.234
    },
    {
      "date": "2018-09-16",
      "place": "将军澳 Tseung Kwan O",
      "n": 3,
      "dist": 0.113
    },
    {
      "date": "2018-09-16",
      "place": "小西湾 Siu Sai Wan",
      "n": 3,
      "dist": 0.129
    },
    {
      "date": "2018-09-16",
      "place": "日出康城 LOHAS Park",
      "n": 3,
      "dist": 0.273
    },
    {
      "date": "2018-09-16",
      "place": "杏花邨 Heng Fa Chuen",
      "n": 3,
      "dist": 0.183
    },
    {
      "date": "2018-09-16",
      "place": "梅窝 Mui Wo",
      "n": 3,
      "dist": 0.223
    },
    {
      "date": "2018-09-16",
      "place": "沙头角 Sha Tau Kok",
      "n": 3,
      "dist": 0.326
    },
    {
      "date": "2018-09-16",
      "place": "沙田 Sha Tin",
      "n": 3,
      "dist": 0.174
    },
    {
      "date": "2018-09-16",
      "place": "流浮山 Lau Fau Shan",
      "n": 3,
      "dist": 0.18
    },
    {
      "date": "2018-09-16",
      "place": "海怡半岛 South Horizons",
      "n": 3,
      "dist": 0.141
    },
    {
      "date": "2018-09-16",
      "place": "石壁 Shek Pik",
      "n": 3,
      "dist": 0.258
    },
    {
      "date": "2018-09-16",
      "place": "石澳 Shek O",
      "n": 3,
      "dist": 0.219
    },
    {
      "date": "2018-09-16",
      "place": "西贡 Sai Kung",
      "n": 3,
      "dist": 0.217
    },
    {
      "date": "2018-09-16",
      "place": "长洲 Cheung Chau",
      "n": 3,
      "dist": 0.191
    },
    {
      "date": "2018-09-16",
      "place": "鲤鱼门 Lei Yue Mun",
      "n": 3,
      "dist": 0.187
    },
    {
      "date": "2023-09-08",
      "place": "旺角 Mong Kok",
      "n": 3,
      "dist": 0.314
    },
    {
      "date": "2023-09-08",
      "place": "柴湾 Chai Wan",
      "n": 3,
      "dist": 0.304
    },
    {
      "date": "2023-09-08",
      "place": "柴湾道 Chai Wan Road",
      "n": 3,
      "dist": 0.267
    },
    {
      "date": "2023-09-08",
      "place": "沙头角 Sha Tau Kok",
      "n": 3,
      "dist": 0.326
    },
    {
      "date": "2023-09-08",
      "place": "环翠道 Wan Tsui Rd",
      "n": 3,
      "dist": 0.123
    },
    {
      "date": "2023-09-08",
      "place": "筲箕湾 Shau Kei Wan",
      "n": 3,
      "dist": 0.161
    },
    {
      "date": "2023-09-08",
      "place": "粉岭 Fanling",
      "n": 3,
      "dist": 0.13
    },
    {
      "date": "2023-09-08",
      "place": "红磡 Hung Hom",
      "n": 3,
      "dist": 0.241
    },
    {
      "date": "2023-09-08",
      "place": "耀兴道 Yiu Hing Rd",
      "n": 3,
      "dist": 0.279
    },
    {
      "date": "2023-09-08",
      "place": "黄大仙 Wong Tai Sin",
      "n": 3,
      "dist": 0.271
    }
  ],
  "nan": [
    {
      "name": "surge_max_m",
      "pct": 43.94
    },
    {
      "name": "impervious_frac",
      "pct": 1.94
    },
    {
      "name": "lu_built_frac",
      "pct": 1.94
    },
    {
      "name": "lu_green_frac",
      "pct": 1.94
    },
    {
      "name": "lu_water_frac",
      "pct": 1.94
    },
    {
      "name": "elderly_frac_gis",
      "pct": 1.36
    },
    {
      "name": "median_income_gis",
      "pct": 1.36
    },
    {
      "name": "pop_density_dcd",
      "pct": 1.36
    },
    {
      "name": "hydro1km_hand_mean",
      "pct": 11.17
    },
    {
      "name": "hydro1km_hand_min",
      "pct": 11.17
    },
    {
      "name": "hydro1km_hand_p10",
      "pct": 11.17
    }
  ]
};

/* 主表时序与分布统计 · 由 flood_risk_dataset_2h_500m.parquet 实算 */
const EVIDENCE_TS = {
  "yearly": [
    {
      "year": 2018,
      "event_days": 5,
      "red": 5,
      "black": 0,
      "pos_day_level": 5
    },
    {
      "year": 2019,
      "event_days": 3,
      "red": 3,
      "black": 0,
      "pos_day_level": 3
    },
    {
      "year": 2020,
      "event_days": 9,
      "red": 7,
      "black": 2,
      "pos_day_level": 9
    },
    {
      "year": 2021,
      "event_days": 4,
      "red": 2,
      "black": 2,
      "pos_day_level": 4
    },
    {
      "year": 2022,
      "event_days": 2,
      "red": 2,
      "black": 0,
      "pos_day_level": 2
    },
    {
      "year": 2023,
      "event_days": 8,
      "red": 5,
      "black": 3,
      "pos_day_level": 8
    },
    {
      "year": 2024,
      "event_days": 4,
      "red": 4,
      "black": 0,
      "pos_day_level": 4
    },
    {
      "year": 2025,
      "event_days": 10,
      "red": 5,
      "black": 5,
      "pos_day_level": 10
    },
    {
      "year": 2026,
      "event_days": 11,
      "red": 9,
      "black": 2,
      "pos_day_level": 11
    }
  ],
  "event_by_month": [
    {
      "month": 1,
      "n": 0
    },
    {
      "month": 2,
      "n": 0
    },
    {
      "month": 3,
      "n": 0
    },
    {
      "month": 4,
      "n": 1
    },
    {
      "month": 5,
      "n": 8
    },
    {
      "month": 6,
      "n": 12
    },
    {
      "month": 7,
      "n": 12
    },
    {
      "month": 8,
      "n": 11
    },
    {
      "month": 9,
      "n": 9
    },
    {
      "month": 10,
      "n": 3
    },
    {
      "month": 11,
      "n": 0
    },
    {
      "month": 12,
      "n": 0
    }
  ],
  "event_warning": {
    "red": 42,
    "black": 14
  },
  "pos_by_slot": [
    {
      "slot": 0,
      "n": 13116
    },
    {
      "slot": 1,
      "n": 13116
    },
    {
      "slot": 2,
      "n": 15736
    },
    {
      "slot": 3,
      "n": 17046
    },
    {
      "slot": 4,
      "n": 23596
    },
    {
      "slot": 5,
      "n": 27539
    },
    {
      "slot": 6,
      "n": 22299
    },
    {
      "slot": 7,
      "n": 19679
    },
    {
      "slot": 8,
      "n": 9183
    },
    {
      "slot": 9,
      "n": 11803
    },
    {
      "slot": 10,
      "n": 14410
    },
    {
      "slot": 11,
      "n": 9170
    }
  ],
  "peak_by_slot": [
    {
      "slot": 0,
      "n": 3897
    },
    {
      "slot": 1,
      "n": 3009
    },
    {
      "slot": 2,
      "n": 5225
    },
    {
      "slot": 3,
      "n": 6879
    },
    {
      "slot": 4,
      "n": 9360
    },
    {
      "slot": 5,
      "n": 10205
    },
    {
      "slot": 6,
      "n": 8492
    },
    {
      "slot": 7,
      "n": 6007
    },
    {
      "slot": 8,
      "n": 3745
    },
    {
      "slot": 9,
      "n": 6887
    },
    {
      "slot": 10,
      "n": 5753
    },
    {
      "slot": 11,
      "n": 3930
    }
  ],
  "warn_by_level": [
    {
      "level": 0,
      "n": 2295240
    },
    {
      "level": 1,
      "n": 255738
    },
    {
      "level": 2,
      "n": 254866
    },
    {
      "level": 3,
      "n": 99116
    }
  ],
  "rain_quant": {
    "event": [
      1.38,
      3.27,
      6.9,
      10.06,
      22.19
    ],
    "nonevent": [
      0.01,
      0.2,
      1.01,
      2.13,
      5.51
    ]
  },
  "rain_hist": [
    {
      "bin": "0-0.1",
      "n": 1073535
    },
    {
      "bin": "0.1-0.5",
      "n": 482363
    },
    {
      "bin": "0.5-1",
      "n": 284904
    },
    {
      "bin": "1-2",
      "n": 373181
    },
    {
      "bin": "2-5",
      "n": 435108
    },
    {
      "bin": "5-10",
      "n": 173608
    },
    {
      "bin": "10-20",
      "n": 61365
    },
    {
      "bin": "20-40",
      "n": 21812
    }
  ],
  "tide_hist": [
    {
      "bin": "-0.5~0.0",
      "n": 76
    },
    {
      "bin": "0.0~0.5",
      "n": 36210
    },
    {
      "bin": "0.5~1.0",
      "n": 386550
    },
    {
      "bin": "1.0~1.5",
      "n": 990738
    },
    {
      "bin": "1.5~2.0",
      "n": 912013
    },
    {
      "bin": "2.0~2.5",
      "n": 506248
    },
    {
      "bin": "2.5~3.0",
      "n": 73186
    },
    {
      "bin": "3.0~3.5",
      "n": 875
    }
  ],
  "dc_rate": [
    {
      "dc": -1,
      "rate": 16.31,
      "n": 39540
    },
    {
      "dc": 27,
      "rate": 14.27,
      "n": 27276
    },
    {
      "dc": 11,
      "rate": 11.41,
      "n": 39456
    },
    {
      "dc": 24,
      "rate": 11.39,
      "n": 32772
    },
    {
      "dc": 14,
      "rate": 9.43,
      "n": 133248
    },
    {
      "dc": 39,
      "rate": 7.7,
      "n": 544944
    },
    {
      "dc": 31,
      "rate": 7.49,
      "n": 66096
    },
    {
      "dc": 34,
      "rate": 6.72,
      "n": 311928
    },
    {
      "dc": 33,
      "rate": 6.63,
      "n": 210360
    },
    {
      "dc": 13,
      "rate": 6.61,
      "n": 44988
    },
    {
      "dc": 38,
      "rate": 6.59,
      "n": 395292
    },
    {
      "dc": 26,
      "rate": 6.35,
      "n": 28116
    },
    {
      "dc": 36,
      "rate": 6.28,
      "n": 372240
    },
    {
      "dc": 23,
      "rate": 6.13,
      "n": 22008
    },
    {
      "dc": 35,
      "rate": 4.94,
      "n": 323892
    },
    {
      "dc": 32,
      "rate": 4.45,
      "n": 141624
    },
    {
      "dc": 12,
      "rate": 3.39,
      "n": 22140
    },
    {
      "dc": 37,
      "rate": 3.38,
      "n": 132924
    },
    {
      "dc": 25,
      "rate": 0.93,
      "n": 16116
    }
  ],
  "top_flood_grids": [
    {
      "grid": "H125086",
      "n": 150
    },
    {
      "grid": "H000016",
      "n": 150
    },
    {
      "grid": "H002009",
      "n": 150
    },
    {
      "grid": "H002011",
      "n": 150
    },
    {
      "grid": "H003009",
      "n": 150
    },
    {
      "grid": "H004010",
      "n": 150
    },
    {
      "grid": "H004021",
      "n": 150
    },
    {
      "grid": "H004022",
      "n": 150
    },
    {
      "grid": "H004023",
      "n": 150
    },
    {
      "grid": "H004024",
      "n": 150
    },
    {
      "grid": "H005020",
      "n": 150
    },
    {
      "grid": "H005021",
      "n": 150
    }
  ],
  "golden": {
    "n_rows": 936,
    "overrides": 348,
    "overrides_flooded": 193
  }
};
