#!/usr/bin/env python3
"""Validate the generated demo network and its local asset references."""

from __future__ import annotations

import csv
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
DATA_PATH = PUBLIC / "synthetic" / "demo-data.json"
ANALYTICS_PATH = ROOT / "data" / "synthetic" / "analytics-events.json"
REPORT_PATH = PUBLIC / "synthetic" / "validation-report.json"
VALID_CATEGORIES = {"Tops", "Knitwear", "Bottoms", "Outerwear", "Dresses", "Shoes", "Accessories"}
REQUESTED_USERNAMES = {
    "chaniwk", "sophiaathanasiou_", "antonis_thomais", "mariaminakokkinou", "ted_lappas",
}


def validate(data: dict) -> dict:
    checks = []
    issues = []
    profiles = data.get("profiles", [])
    items = data.get("items", [])
    posts = data.get("posts", [])
    follows = data.get("follows", [])
    events = data.get("events", [])
    audience_ids = set(data.get("audienceAccounts", []))
    profile_by_id = {profile.get("id"): profile for profile in profiles}
    item_by_id = {item.get("id"): item for item in items}
    post_by_id = {post.get("id"): post for post in posts}
    source_by_id = {}
    for filename in ("products.csv", "products2.csv"):
        with (PUBLIC / "clothing" / filename).open(newline="", encoding="utf-8-sig") as source:
            source_by_id.update({row["id"]: row for row in csv.DictReader(source)})

    def check(name: str, condition: bool, detail: str = "") -> None:
        checks.append({"name": name, "passed": bool(condition), "detail": detail})
        if not condition:
            issues.append({"check": name, "detail": detail})

    check("exactly_105_synthetic_profiles", len(profiles) == 105, f"found {len(profiles)}")
    check("requested_usernames_exist", REQUESTED_USERNAMES <= {profile.get("username") for profile in profiles})
    check("synthetic_dataset_marker", data.get("syntheticOnly") is True)
    check("unique_profile_ids", len(profile_by_id) == len(profiles))
    check("unique_usernames", len({profile.get("username") for profile in profiles}) == len(profiles))
    check("unique_display_names", len({profile.get("name") for profile in profiles}) == len(profiles))
    check("all_required_profile_fields", all(
        all(profile.get(field) not in (None, "", []) for field in (
            "username", "name", "avatar", "bio", "aesthetic", "preferredColors",
            "favoriteCategories", "preferredOccasions", "createdAt", "wardrobeItemIds", "postIds", "savedOutfits",
        ))
        and profile.get("isSynthetic") is True
        and isinstance(profile.get("isPublic"), bool)
        and isinstance(profile.get("wardrobePublic"), bool)
        for profile in profiles
    ))
    check("unique_item_ids", len(item_by_id) == len(items))
    check("unique_post_ids", len(post_by_id) == len(posts))
    check("unique_event_ids", len({event.get("id") for event in events}) == len(events))
    check("unique_follow_ids", len({edge.get("id") for edge in follows}) == len(follows))
    check("unique_follow_edges", len({(edge.get("fromUserId"), edge.get("toUserId")) for edge in follows}) == len(follows))
    check("all_wardrobes_have_50_to_100_items", all(50 <= len(profile["wardrobeItemIds"]) <= 100 for profile in profiles))
    profile_posts = {profile["id"]: [post for post in posts if post.get("author") == profile["id"]] for profile in profiles}
    check("non_influencers_have_8_to_15_posts", all(
        8 <= len(profile_posts[profile["id"]]) <= 15
        for profile in profiles if not profile.get("influencer")
    ))
    influencers = [profile for profile in profiles if profile.get("influencer")]
    check("influencers_have_20_to_50_posts", all(20 <= len(profile_posts[profile["id"]]) <= 50 for profile in influencers))
    check("seven_influencer_profiles", len(influencers) == 7, f"found {len(influencers)}")

    valid_images = 0
    source_images: dict[str, set[tuple[str, str]]] = {}
    invalid_item_refs = []
    for item in items:
        owner = profile_by_id.get(item.get("ownerId"))
        source = source_by_id.get(item.get("sourceProductId"))
        image = item.get("image", "")
        file_path = PUBLIC / image.lstrip("/") if image.startswith("/") else None
        if file_path and file_path.is_file():
            valid_images += 1
        else:
            invalid_item_refs.append(item.get("id"))
        if item.get("ownerId") not in profile_by_id or item.get("category") not in VALID_CATEGORIES:
            invalid_item_refs.append(item.get("id"))
        if item.get("sourceType") not in {"existing", "generated", "reused"}:
            invalid_item_refs.append(item.get("id"))
        if not all(item.get(field) for field in ("material", "season", "styleTags", "occasions", "uploadDate")):
            invalid_item_refs.append(item.get("id"))
        if source:
            if source.get("category") != item.get("category") or source.get("color") != item.get("color"):
                invalid_item_refs.append(item.get("id"))
            source_images.setdefault(image, set()).add((source.get("id", ""), source.get("color", "")))
        else:
            invalid_item_refs.append(item.get("id"))
        if owner and item.get("id") not in owner["wardrobeItemIds"]:
            invalid_item_refs.append(item.get("id"))
    check("all_clothing_images_exist", valid_images == len(items), f"{valid_images}/{len(items)} local clothing image paths exist")
    check("valid_categories_source_and_metadata", not invalid_item_refs, f"{len(invalid_item_refs)} invalid item records")
    check("no_image_color_mismatch", all(len({color for _, color in values}) == 1 for values in source_images.values()))
    check("unique_avatar_paths", len({profile.get("avatar") for profile in profiles}) == len(profiles))
    check("all_profile_avatars_exist", all(
        profile.get("avatar", "").startswith("/")
        and (PUBLIC / profile["avatar"].lstrip("/")).is_file()
        for profile in profiles
    ))

    post_errors = []
    for post in posts:
        author_id = post.get("author")
        author = profile_by_id.get(author_id)
        selected_ids = post.get("itemIds", [])
        selected = [item_by_id.get(item_id) for item_id in selected_ids]
        categories = {item.get("category") for item in selected if item}
        complete = (
            "Shoes" in categories
            and (
                "Dresses" in categories
                or ({"Bottoms"} <= categories and bool(categories & {"Tops", "Knitwear"}))
            )
        )
        if (
            author is None
            or not selected_ids
            or any(item is None or item.get("ownerId") != author_id for item in selected)
            or not complete
            or len(selected_ids) != len(set(selected_ids))
            or post.get("imageType") != "outfit-composition"
            or not post.get("occasion")
            or not post.get("styleTags")
            or (post.get("sponsored") and post.get("brandName") not in data.get("fictionalBrands", []))
        ):
            post_errors.append(post.get("id"))
        if author and post.get("id") not in author["postIds"]:
            post_errors.append(post.get("id"))
    check("every_post_has_valid_owner_complete_outfit_and_tags", not post_errors, f"{len(post_errors)} invalid posts")

    valid_actor_ids = set(profile_by_id) | audience_ids
    interaction_errors = []
    liked_posts_by_user = {profile["id"]: set() for profile in profiles}
    saved_posts_by_user = {profile["id"]: set() for profile in profiles}
    post_interactions = Counter()
    for post in posts:
        author_id = post.get("author")
        likes = post.get("likes", [])
        saves = post.get("saves", [])
        comments = post.get("comments", [])
        if len(likes) != len(set(likes)) or any(user_id not in valid_actor_ids or user_id == author_id for user_id in likes):
            interaction_errors.append(post["id"])
        if len(saves) != len(set(saves)) or any(user_id not in valid_actor_ids or user_id == author_id for user_id in saves):
            interaction_errors.append(post["id"])
        for user_id in likes:
            post_interactions[("like", post["id"], user_id)] += 1
            if user_id in liked_posts_by_user:
                liked_posts_by_user[user_id].add(post["id"])
        for user_id in saves:
            post_interactions[("save", post["id"], user_id)] += 1
            if user_id in saved_posts_by_user:
                saved_posts_by_user[user_id].add(post["id"])
        if len({comment.get("id") for comment in comments}) != len(comments):
            interaction_errors.append(post["id"])
        for comment in comments:
            if comment.get("userId") not in profile_by_id or not comment.get("text"):
                interaction_errors.append(post["id"])
            post_interactions[("comment", post["id"], comment.get("userId"))] += 1

    follow_counts = Counter()
    following_counts = Counter()
    follow_pairs = set()
    for edge in follows:
        source_id, target_id = edge.get("fromUserId"), edge.get("toUserId")
        if source_id not in profile_by_id or target_id not in profile_by_id or source_id == target_id:
            interaction_errors.append(edge.get("id"))
        follow_counts[target_id] += 1
        following_counts[source_id] += 1
        follow_pairs.add((source_id, target_id))
    audience_follow_counts = Counter()
    follow_event_pairs = Counter()
    impression_posts = set()
    for event in events:
        event_type = event.get("type")
        actor_id = event.get("actorId")
        target_id = event.get("targetId")
        post_id = event.get("postId")
        if actor_id not in valid_actor_ids or target_id not in profile_by_id:
            interaction_errors.append(event.get("id"))
            continue
        if event_type == "follow":
            follow_event_pairs[(actor_id, target_id)] += 1
            if actor_id in audience_ids:
                audience_follow_counts[target_id] += 1
            elif (actor_id, target_id) not in follow_pairs:
                interaction_errors.append(event.get("id"))
        elif event_type in {"like", "comment", "save", "impression"}:
            post = post_by_id.get(post_id)
            if post is None or post.get("author") != target_id:
                interaction_errors.append(event.get("id"))
            elif event_type == "impression":
                impression_posts.add(post_id)
                if not event.get("impressions", 0) or not event.get("reach", 0):
                    interaction_errors.append(event.get("id"))
            else:
                post_interactions[(event_type, post_id, actor_id)] -= 1
        elif event_type in {"profile_view", "wardrobe_view", "wardrobe_click"}:
            target = profile_by_id[target_id]
            authorized = actor_id != target_id
            if event_type == "profile_view" and not target["isPublic"]:
                authorized = authorized and actor_id in target["followerIds"]
            if event_type in {"wardrobe_view", "wardrobe_click"} and not target["wardrobePublic"]:
                authorized = authorized and actor_id in target["followerIds"]
            if not authorized:
                interaction_errors.append(event.get("id"))
            if event_type == "wardrobe_click":
                item = item_by_id.get(event.get("itemId"))
                if item is None or item.get("ownerId") != target_id:
                    interaction_errors.append(event.get("id"))
        else:
            interaction_errors.append(event.get("id"))

    check("all_posts_have_timestamped_impression_records", impression_posts == set(post_by_id))
    check("interaction_events_match_post_records", not any(post_interactions.values()), f"{sum(abs(value) for value in post_interactions.values())} event/record mismatches")
    check("all_interactions_reference_valid_records", not interaction_errors, f"{len(interaction_errors)} invalid interaction references")
    check("all_follows_have_timestamped_events", all(
        follow_event_pairs[(edge["fromUserId"], edge["toUserId"])] == 1 for edge in follows
    ))
    check("no_duplicate_audience_follow_events", all(
        count == 1 for (actor_id, _), count in follow_event_pairs.items() if actor_id in audience_ids
    ))
    check("exact_requested_creator_audiences", all(
        audience_follow_counts.get(profile_id, 0) == expected_count
        for profile_id, expected_count in data.get("influencerFollowerTargets", {}).items()
    ))

    for profile in profiles:
        profile_id = profile["id"]
        if (
            len(profile["followerIds"]) != len(set(profile["followerIds"]))
            or len(profile["followingIds"]) != len(set(profile["followingIds"]))
            or set(profile["followerIds"]) != {source for source, target in follow_pairs if target == profile_id}
            or set(profile["followingIds"]) != {target for source, target in follow_pairs if source == profile_id}
        ):
            interaction_errors.append(profile_id)
        if set(profile.get("likedPostIds", [])) != liked_posts_by_user[profile_id]:
            interaction_errors.append(profile_id)
        if set(profile.get("savedOutfits", [])) != saved_posts_by_user[profile_id]:
            interaction_errors.append(profile_id)
        if {post_id for post_id, post in post_by_id.items() if post["author"] == profile_id} != set(profile["postIds"]):
            interaction_errors.append(profile_id)
    check("profile_relations_and_saved_likes_match_records", not interaction_errors, f"{len(interaction_errors)} invalid references")
    check("privacy_and_public_feed_visibility", all(
        post.get("visibility") == ("public" if profile_by_id[post["author"]]["isPublic"] else "private")
        for post in posts
    ))
    check("private_wardrobes_have_private_item_visibility", all(
        item.get("visibility") == ("public" if profile_by_id[item["ownerId"]]["wardrobePublic"] else "private")
        for item in items
    ))
    relationship_counts = data.get("relationshipCounts", {})
    check("relationship_counts_derive_from_edges_and_events", all(
        relationship_counts.get(profile["id"], {}).get("followers")
        == len(profile["followerIds"]) + audience_follow_counts[profile["id"]]
        and relationship_counts.get(profile["id"], {}).get("following") == len(profile["followingIds"])
        for profile in profiles
    ))
    check("influencer_follower_range", all(
        15000 <= relationship_counts.get(profile["id"], {}).get("followers", 0) <= 250000
        for profile in influencers
    ))

    event_counts = Counter(event["type"] for event in events)
    counts = {
        "profiles": len(profiles),
        "influencers": len(influencers),
        "clothingItems": len(items),
        "posts": len(posts),
        "follows": len(follows) + audience_follow_counts.total(),
        "likes": sum(len(post.get("likes", [])) for post in posts),
        "comments": sum(len(post.get("comments", [])) for post in posts),
        "savedOutfits": sum(len(post.get("saves", [])) for post in posts),
        "profileViews": event_counts["profile_view"],
        "wardrobeViews": event_counts["wardrobe_view"],
        "wardrobeClicks": event_counts["wardrobe_click"],
        "impressions": sum(event.get("impressions", 0) for event in events if event.get("type") == "impression"),
        "reach": sum(event.get("reach", 0) for event in events if event.get("type") == "impression"),
        "socialInteractions": sum(event_counts[event_type] for event_type in (
            "follow", "like", "comment", "save", "profile_view", "wardrobe_view", "wardrobe_click",
        )),
        "events": len(events),
        "publicProfiles": sum(bool(profile.get("isPublic")) for profile in profiles),
        "privateProfiles": sum(not profile.get("isPublic") for profile in profiles),
        "publicWardrobes": sum(bool(profile.get("wardrobePublic")) for profile in profiles),
        "validClothingImagePaths": valid_images,
        "uniqueReusedClothingImageFiles": len(source_images),
    }
    return {
        "valid": not issues,
        "seed": data.get("seed"),
        "schemaVersion": data.get("schemaVersion"),
        "counts": counts,
        "checks": checks,
        "issues": issues,
        "limitations": [
            "The supplied CSVs do not include material metadata; unsupplied materials remain unspecified and explicit name-based guesses are marked inferred.",
            "Clothing photos are reused from the supplied local catalog; no new garment photographs were generated.",
            "The app is a local browser demo, not a server-backed multi-account social network; client-side demo analytics cannot be secured from a determined browser user.",
        ],
    }


def main() -> None:
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    analytics = json.loads(ANALYTICS_PATH.read_text(encoding="utf-8"))
    data.update(analytics)
    report = validate(data)
    report["generation"] = {
        "seed": data.get("seed"),
        "referenceTime": data.get("referenceTime"),
        "clothingImagesGenerated": sum(item.get("sourceType") == "generated" for item in data.get("items", [])),
        "clothingImagesReused": sum(item.get("sourceType") in {"existing", "reused"} for item in data.get("items", [])),
        "uniqueExistingClothingImagesReused": len({
            item.get("image") for item in data.get("items", [])
            if item.get("sourceType") in {"existing", "reused"}
        }),
        "profileAvatarsGeneratedAsLocalSvgIllustrations": sum(
            profile.get("avatar", "").endswith(".svg") for profile in data.get("profiles", [])
        ),
        "materialMetadata": "inferred only where the product name is explicit; otherwise not specified",
    }
    REPORT_PATH.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2))
    if not report["valid"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
