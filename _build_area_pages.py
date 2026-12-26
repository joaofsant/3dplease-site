#!/usr/bin/env python3
"""Build the area pages (3d-printing-*.html), the "Photo to 3D" page (idea.html, script in idea.js), sitemap.xml and robots.txt.

Run from the repo root:  python3 _build_area_pages.py
Files starting with "_" are not published by GitHub Pages (Jekyll skips them).
Prices and postage below must match CONFIG in index.html.
"""
import html
import json
from datetime import date
from pathlib import Path
from urllib.parse import quote

SITE = "https://3dplease.ie"
PHONE = "+353832059510"
EMAIL = "hello@3dplease.ie"
QUOTE_URL = "/?loc=ireland#order"   # home page, Ireland version, scrolled to the quote tool
TODAY = date.today().isoformat()

PRICE_FROM = "€6"
GOOGLE_REVIEWS = "https://g.page/r/CYiCOIpLPXshEAE"
MODEL_PRICE = "€9"   # "Photo to 3D": 6 versions, for one model or several (idea.html). The charge itself is set in the Apps Script "3D Please models"
POST_SMALL = "€5"
POST_LARGE = "€9"
POST_SMALL_RULE = "whole order up to 250 g and longest side up to 200 mm"

# ---------------------------------------------------------------- shared copy
FILES_FAQ = (
    "What files can I send?",
    "STL, 3MF, OBJ and STEP all get an instant price. Files up to 25 MB, and parts up to "
    "256 mm on each side. Bigger parts can be printed in sections for you to put together. "
    "If a file can't be read automatically, send it anyway and we'll price it by hand.",
)
PAY_FAQ = (
    "How do I pay?",
    "By card, Apple Pay or Google Pay when you order, on a secure Stripe checkout. If we price "
    "your file by hand, we send you a payment link. Prefer Revolut or bank transfer? Just ask.",
)
NOFILE_FAQ = (
    "I don't have a 3D file. Can you still help?",
    'Most everyday parts already exist as free models on '
    '<a href="https://www.printables.com/" target="_blank" rel="noopener">Printables</a>, '
    '<a href="https://makerworld.com/" target="_blank" rel="noopener">MakerWorld</a> or '
    '<a href="https://www.thingiverse.com/" target="_blank" rel="noopener">Thingiverse</a>. '
    "Download the STL or 3MF and upload it, or send us the link on WhatsApp. No file at all? "
    '<a href="/idea">Start from a photo or a description</a>: your own 3D model for €9, and you see '
    "it in 3D before you decide to print it.",
)

def delivery_faq(place):
    return (
        f"How long does delivery to {place} take?",
        "Standard prints are ready in 2–3 days. If you choose Next day in the quote, it's included "
        "for prints under 4 hours (+€3 for longer ones, when there's capacity). We post it the day "
        f"it's ready, and An Post usually delivers to {place} the next working day.",
    )

def postage_faq(place):
    q = "How much is postage?" if place.startswith("anywhere") else f"How much is postage to {place}?"
    return (
        q,
        f"{POST_SMALL} if the whole order weighs up to 250 g and its longest side is up to 200 mm, {POST_LARGE} for anything bigger. The price box adds "
        "the right one, so you see the full total before you order.",
    )

def collect_faq(place):
    return (
        f"Can I collect in {place}?",
        f"No, we don't have a pickup point in {place}. Everything is printed in Cork and sent by "
        'An Post. If you\'re ever in Cork, collection in the city centre is free — choose '
        '"Collect in Cork" in the quote.',
    )

# Northern Ireland: An Post charges the same as within the Republic (Zone 1), no customs
# form; Royal Mail does the last leg, so delivery takes a little longer.
NI_DELIVERY_FAQ = (
    "How long does delivery take?",
    "Standard prints are ready in 2–3 days, or the next day if you choose Next day in the quote "
    "(included for prints under 4 hours, +€3 for longer ones when there's capacity). We post it the "
    "day it's ready. An Post hands it to Royal Mail for delivery in Northern Ireland, so allow a "
    "little longer than for an address in the Republic.",
)
NI_CUSTOMS_FAQ = (
    "Is there customs or anything to pay on delivery?",
    "No. An Post treats Northern Ireland the same as the Republic: no customs form, no import "
    "charge, nothing to pay on the doorstep. The total you see before you order is what you pay.",
)
NI_PAY_FAQ = (
    "Can I pay in pounds?",
    "Prices are in euro. You pay by card when you order, and a UK card works fine: your bank "
    "converts from pounds for you. Apple Pay and Google Pay work too.",
)
NI_POSTCODE_FAQ = (
    "What do I put in the postcode box?",
    "Your normal BT postcode, like BT1 5GS. The order form takes Northern Ireland postcodes as well "
    "as Eircodes.",
)

def ni_postage_faq(place):
    q = "How much is postage?" if place is None else f"How much is postage to {place}?"
    return (
        q,
        f"{POST_SMALL} if the whole order weighs up to 250 g and its longest side is up to 200 mm, "
        f"{POST_LARGE} for anything bigger — the same as within the Republic. The price box adds it "
        "before you order.",
    )

REVIEWS = [
    ("Highly professional work and top quality. The pieces came out exactly as I wanted, with a flawless finish and fast delivery. Totally recommend!", "Irene A."),
    ("Amazing service! Ordered a custom piece for my hobbyist RC car and it worked without a hassle!", "fox clock"),
    ("Very nice guy, great communication and quick turn around.", "Richard O."),
]

# ---------------------------------------------------------------- pages
PAGES = [
    {
        "slug": "ireland",
        "place": "Ireland",
        "nav_name": "All of Ireland",
        "area_type": "Country",
        "title": "3D Printing Service Ireland — Instant Price | 3D Please",
        "description": "Online 3D printing for anywhere in Ireland. Upload an STL, 3MF, OBJ or STEP file and see the price in seconds. Printed in Cork, posted by An Post from €5.",
        "tag": "Printed in Cork · Posted all over Ireland",
        "h1": "3D printing service<br><em>for all of Ireland.</em>",
        "body": f"Upload your file and see the price in seconds. We print it in Cork and post it to any address with an Eircode — {POST_SMALL} for small parts, {POST_LARGE} for bigger ones. No account needed.",
        "intro_title": "Online 3D printing, priced on the spot",
        "intro": [
            "Drop your file into the quote tool and the price appears as soon as it loads. Pick PLA, PETG or flexible TPU, a colour and a strength, and the price updates as you go. Postage is added before you order, so there are no surprises at the end.",
            "You pay by card when you order. If your file has a problem, we tell you before anything prints.",
        ],
        "uses": [
            ("Replacement parts", "A broken clip, knob, bracket or cover. Most everyday parts already exist as free models — find yours on Printables, MakerWorld or Thingiverse and upload it."),
            ("Prototypes and test parts", "Test a design before you commit to a big batch. Change the file, upload it again and see the new price straight away."),
            ("Projects and hobbies", "Student projects, RC and drone parts, models and organisers. Up to 256 mm prints in one piece; bigger parts are printed in sections."),
        ],
        "faq": [
            ("Which parts of Ireland do you post to?", 'Every county in the Republic of Ireland — any address with an Eircode, which the order form asks for — and <a href="/3d-printing-northern-ireland">Northern Ireland</a>, with your BT postcode. Cities, towns and rural addresses all cost the same to post.'),
            ("How long does it take?", delivery_faq("your address")[1]),
            ("How much is postage?", f"{POST_SMALL} if the whole order weighs up to 250 g and its longest side is up to 200 mm, {POST_LARGE} for anything bigger. It's the same price to every address in Ireland, and the price box adds it before you order."),
            ("Can I collect instead?", 'Yes, collection in Cork City centre is free. Choose "Collect in Cork" in the quote.'),
            FILES_FAQ,
            NOFILE_FAQ,
        ],
    },
    {
        "slug": "county-cork",
        "place": "County Cork",
        "nav_name": "County Cork",
        "area_type": "AdministrativeArea",
        "collect": True,
        "title": "3D Printing County Cork — Kinsale, Cobh, Midleton | 3D Please",
        "description": "3D printing for Kinsale, Carrigaline, Cobh, Midleton, Mallow and the rest of County Cork. Instant price, free collection in Cork City or An Post from €5.",
        "tag": "Printed in Cork City · Collect or post",
        "h1": "3D printing for<br><em>all of County Cork.</em>",
        "body": f"From Kinsale to Mallow, Cobh to Clonakilty: upload your file and see the price in seconds. Collect it for free in Cork City centre, or get it posted for {POST_SMALL} (small parts) or {POST_LARGE} (bigger ones).",
        "intro_title": "Collect on your next trip into the city, or get it posted",
        "intro": [
            "If you're in Cork City anyway — for work, college or shopping — choose \"Collect in Cork\" in the quote and pick it up for free. Otherwise An Post brings it to your door, usually the next working day after it's posted.",
            "Standard prints are ready in 2–3 days, or the next day if you choose it (included for prints under 4 hours). If your file has a problem, we tell you before anything prints.",
        ],
        "uses": [
            ("Harbour towns: Cobh, Carrigaline, Kinsale", "Mounts, caps and clips for boats, bikes and outdoor gear. Choose PETG for anything that lives outside."),
            ("East, North and West Cork", "Replacement knobs, brackets and covers for the house, the workshop or the farm in Midleton, Youghal, Mallow, Bandon or Clonakilty. Not for safety-critical or load-bearing parts."),
            ("Students and commuters", "Studying or working in the city — UCC, MTU or an office in town? Choose collection and pick your print up on the way home."),
        ],
        "faq": [
            ("Which towns do you cover?", "All of County Cork: Kinsale, Carrigaline, Cobh, Midleton, Ballincollig, Bandon, Mallow, Youghal, Clonakilty, Macroom, Fermoy, Skibbereen and everywhere in between. Any address with an Eircode."),
            ("Can I collect instead of paying for postage?", 'Yes. Collection in Cork City centre is free. Choose "Collect in Cork" in the quote and we agree the pickup with you.'),
            ("How long does it take?", delivery_faq("your town")[1]),
            postage_faq("anywhere in the county"),
            FILES_FAQ,
            PAY_FAQ,
        ],
    },
    {
        "slug": "dublin",
        "place": "Dublin",
        "nav_name": "Dublin",
        "area_type": "City",
        "title": "3D Printing Dublin — Instant Price, Posted | 3D Please",
        "description": "3D printing for Dublin: upload your STL, 3MF, OBJ or STEP and see the price in seconds. Printed in Cork, posted to your Dublin address by An Post from €5.",
        "tag": "Printed in Cork · Posted to Dublin",
        "h1": "3D printing for Dublin,<br><em>posted to your door.</em>",
        "body": f"Upload your file and get the price in seconds, any time of day. We print it in Cork and send it to your home, office or college address in Dublin by An Post: {POST_SMALL} for small parts, {POST_LARGE} for bigger ones.",
        "intro_title": "No waiting for a quote by email",
        "intro": [
            "The price is on the screen the moment your file loads, and ordering takes about a minute. Choose Next day and a small print ordered on Monday is usually made on Tuesday and in Dublin on Wednesday.",
            "If your file has a problem, we tell you before anything prints.",
        ],
        "uses": [
            ("College and course projects", "Brackets, enclosures and models for projects at TU Dublin, Trinity, UCD, DCU or anywhere else. Upload the file and it comes to your door by post."),
            ("Fixes for flats and rentals", "Replacement knobs, shelf pins, cable clips and appliance covers. Find the part as a free model, upload it, and it arrives by post."),
            ("Hardware prototypes", "Enclosures, mounts and test parts for early products. Change the file and get a new price in seconds, without emails back and forth."),
        ],
        "faq": [
            delivery_faq("Dublin"),
            postage_faq("Dublin"),
            ("Can you post to an office or college address?", "Yes, any Dublin address with an Eircode. Put a name and a note on the order so it reaches the right desk or room."),
            collect_faq("Dublin"),
            FILES_FAQ,
            PAY_FAQ,
        ],
    },
    {
        "slug": "limerick",
        "place": "Limerick",
        "nav_name": "Limerick",
        "area_type": "City",
        "title": "3D Printing Limerick — Instant Price, Posted | 3D Please",
        "description": "3D printing for Limerick: upload your STL, 3MF, OBJ or STEP and see the price in seconds. Printed in Cork, posted to Limerick by An Post from €5.",
        "tag": "Printed in Cork · Posted to Limerick",
        "h1": "3D printing for Limerick,<br><em>posted to your door.</em>",
        "body": f"Upload your file and see the price in seconds. We print it in Cork and post it to any address in Limerick city or county: {POST_SMALL} for small parts, {POST_LARGE} for bigger ones.",
        "intro_title": "From your file to your door in Limerick",
        "intro": [
            "Choose Next day in the quote and a small print is made the day after you order and posted the same day; An Post usually delivers the next working day. Standard is 2–3 days, and the quote shows the options for bigger prints.",
            "You see the full price, postage included, before you order. If your file has a problem, we tell you before anything prints.",
        ],
        "uses": [
            ("UL and TUS projects", "Final-year builds, robotics parts and enclosures for students at the University of Limerick or TUS. Upload the file and it comes to you by post."),
            ("Workshop and home repairs", "Spacers, brackets, handles and covers that aren't sold any more. Search for the part on Printables or MakerWorld, upload it, done."),
            ("Drones, RC and hobby parts", "Mounts, guards and replacement parts. Choose PETG for anything that takes knocks or sits near heat."),
        ],
        "faq": [
            delivery_faq("Limerick"),
            postage_faq("Limerick"),
            ("Can I get it faster?", "Choose Next day in the quote: it's included for prints under 4 hours, and +€3 for longer ones when there's capacity. If it's really urgent, message us on WhatsApp before you order and we'll tell you honestly what's possible."),
            collect_faq("Limerick"),
            FILES_FAQ,
            NOFILE_FAQ,
        ],
    },
    {
        "slug": "galway",
        "place": "Galway",
        "nav_name": "Galway",
        "area_type": "City",
        "title": "3D Printing Galway — Instant Price, Posted | 3D Please",
        "description": "3D printing for Galway: upload your STL, 3MF, OBJ or STEP and see the price in seconds. Printed in Cork, posted to Galway by An Post from €5.",
        "tag": "Printed in Cork · Posted to Galway",
        "h1": "3D printing for Galway,<br><em>priced in seconds.</em>",
        "body": f"Upload your file and the price appears straight away. We print it in Cork and post it to any address in Galway city or county: {POST_SMALL} for small parts, {POST_LARGE} for bigger ones.",
        "intro_title": "Upload in Galway, delivered to your door",
        "intro": [
            "You choose the material, colour and strength in the quote and see the total with postage before you order. With Next day chosen, small prints are made the next day and posted the same day; An Post usually delivers to Galway the working day after.",
            "You pay by card when you order. If your file has a problem, we tell you before anything prints.",
        ],
        "uses": [
            ("University of Galway and ATU projects", "Parts for engineering, design and science projects. Upload the file from wherever you are and it arrives by post."),
            ("Product prototypes", "Check fit and form before you commit to a production run. PLA for a clean look, PETG for parts that need to flex or handle heat."),
            ("Outdoor and sports kit", "Clips, mounts, caps and spacers for bikes, boats and camping gear. PETG copes with heat better than PLA."),
        ],
        "faq": [
            delivery_faq("Galway"),
            postage_faq("Galway"),
            ("What if my part is bigger than 256 mm?", "We can print it in sections that you put together afterwards. Send the file on WhatsApp and we'll tell you how we'd split it and what it costs."),
            collect_faq("Galway"),
            FILES_FAQ,
            PAY_FAQ,
        ],
    },
    {
        "slug": "waterford",
        "place": "Waterford",
        "nav_name": "Waterford",
        "area_type": "City",
        "title": "3D Printing Waterford — Instant Price, Posted | 3D Please",
        "description": "3D printing for Waterford: upload your STL, 3MF, OBJ or STEP and see the price in seconds. Printed in Cork, posted to Waterford by An Post from €5.",
        "tag": "Printed in Cork · Posted to Waterford",
        "h1": "3D printing for Waterford,<br><em>posted to your door.</em>",
        "body": f"Upload your file and see the price in seconds. We print it in Cork and post it to any address in Waterford city or county: {POST_SMALL} for small parts, {POST_LARGE} for bigger ones.",
        "intro_title": "Small parts, small prices",
        "intro": [
            f"Simple parts like hooks, clips and brackets usually come in between {PRICE_FROM} and €12, plus {POST_SMALL} postage. Upload the file to see the exact price for yours.",
            "Standard prints are ready in 2–3 days, or the next day if you choose it (included for prints under 4 hours). An Post usually delivers to Waterford the next working day. If your file has a problem, we tell you before anything prints.",
        ],
        "uses": [
            ("SETU projects", "Parts and enclosures for engineering and design students at SETU in Waterford. Upload the file and it comes to you by post."),
            ("Home and garden fixes", "Hooks, brackets, plant labels and replacement caps. Most of these already exist as free models you can upload."),
            ("Models and tabletop gaming", "Terrain, scenery, organisers and display stands. For extra-fine detail, add a note to your order and we'll print it with finer layers."),
        ],
        "faq": [
            delivery_faq("Waterford"),
            postage_faq("Waterford"),
            collect_faq("Waterford"),
            ("PLA, PETG or TPU?", "PLA suits most things: clean finish and accurate, for indoor parts, prototypes and models. PETG is stronger and handles heat better, for parts under stress or outdoors. TPU is flexible, for anything that needs to bend, grip or absorb knocks. PETG is +€1 per order, TPU +€2."),
            FILES_FAQ,
            NOFILE_FAQ,
        ],
    },
    {
        "slug": "kilkenny",
        "place": "Kilkenny",
        "nav_name": "Kilkenny",
        "area_type": "City",
        "title": "3D Printing Kilkenny — Instant Price, Posted | 3D Please",
        "description": "3D printing for Kilkenny: upload your STL, 3MF, OBJ or STEP and see the price in seconds. Printed in Cork, posted to Kilkenny by An Post from €5.",
        "tag": "Printed in Cork · Posted to Kilkenny",
        "h1": "3D printing for Kilkenny,<br><em>city and county.</em>",
        "body": f"Upload your file and see the price in seconds. We print it in Cork and post it anywhere An Post delivers in Kilkenny, rural addresses included: {POST_SMALL} for small parts, {POST_LARGE} for bigger ones.",
        "intro_title": "Same price to post, wherever you are in the county",
        "intro": [
            "Postage depends on the size of the parcel, not the address, so a farm outside Callan pays the same as the city centre. You see the total before you order.",
            "Standard prints are ready in 2–3 days, or the next day if you choose it (included for prints under 4 hours). An Post usually delivers the next working day. If your file has a problem, we tell you before anything prints.",
        ],
        "uses": [
            ("Makers and designers", "Jigs, stencils, display stands and small batches for craft and design work. Change the file and see the new price straight away."),
            ("Farm, workshop and machine parts", "Knobs, covers, cable guides and spacers for kit that's out of production. Not for safety-critical or load-bearing parts. PETG is better outdoors or near heat."),
            ("Gifts and personal pieces", "Name tags, keyrings, desk items and models. Upload something you found on Printables or MakerWorld, or a model you made yourself."),
        ],
        "faq": [
            delivery_faq("Kilkenny"),
            postage_faq("Kilkenny"),
            ("Do you post to rural addresses?", "Yes, anywhere An Post delivers. The order form asks for your Eircode, and the postage is the same as for the city."),
            collect_faq("Kilkenny"),
            FILES_FAQ,
            PAY_FAQ,
        ],
    },
    {
        "slug": "wexford",
        "place": "Wexford",
        "nav_name": "Wexford",
        "area_type": "City",
        "title": "3D Printing Wexford — Instant Price, Posted | 3D Please",
        "description": "3D printing for Wexford, Gorey, Enniscorthy and New Ross: upload your STL, 3MF, OBJ or STEP and see the price in seconds. Posted from Cork from €5.",
        "tag": "Printed in Cork · Posted to Wexford",
        "h1": "3D printing for Wexford,<br><em>town and county.</em>",
        "body": f"Upload your file and see the price in seconds. We print it in Cork and post it anywhere in County Wexford — Wexford town, Gorey, Enniscorthy, New Ross: {POST_SMALL} for small parts, {POST_LARGE} for bigger ones.",
        "intro_title": "One price to post, from Gorey to Rosslare",
        "intro": [
            "Upload an STL, 3MF, OBJ or STEP file, choose PLA, PETG or flexible TPU and a colour, and the price updates as you go. Postage is added before you order and costs the same to every address in the county.",
            "Standard prints are ready in 2–3 days, or the next day if you choose it (included for prints under 4 hours). An Post usually delivers to Wexford the next working day. If your file has a problem, we tell you before anything prints.",
        ],
        "uses": [
            ("Boats, bikes and outdoor kit", "Clips, caps, guides and mounts for gear that lives outside. PETG copes with heat better than PLA. Not for safety-critical parts."),
            ("House, caravan and holiday-home fixes", "Replacement knobs, hooks, covers and organisers. Most of these already exist as free models you can upload."),
            ("Students and makers", "Project parts, enclosures and models. Upload the file from wherever you are and it comes to you by post."),
        ],
        "faq": [
            delivery_faq("Wexford"),
            postage_faq("Wexford"),
            ("Do you post to Gorey, Enniscorthy, New Ross and Rosslare?", "Yes, anywhere in County Wexford with an Eircode, at the same price as Wexford town."),
            collect_faq("Wexford"),
            FILES_FAQ,
            PAY_FAQ,
        ],
    },
    {
        "slug": "sligo",
        "place": "Sligo",
        "nav_name": "Sligo",
        "area_type": "City",
        "title": "3D Printing Sligo — Instant Price, Posted | 3D Please",
        "description": "3D printing for Sligo: upload your STL, 3MF, OBJ or STEP and see the price in seconds. Printed in Cork, posted to Sligo by An Post from €5.",
        "tag": "Printed in Cork · Posted to Sligo",
        "h1": "3D printing for Sligo,<br><em>across the country.</em>",
        "body": f"Sligo is a long way from Cork, but the postage isn't: {POST_SMALL} for small parts, {POST_LARGE} for bigger ones, anywhere in the county. Upload your file and see the price in seconds.",
        "intro_title": "The far side of the country, the same postage",
        "intro": [
            "Postage is priced by the size of the parcel, not the distance, so Sligo pays the same as anywhere else. Standard prints are ready in 2–3 days, or the next day if you choose it (included for prints under 4 hours), and An Post usually delivers the next working day.",
            "You pay by card when you order. If your file has a problem, we tell you before anything prints.",
        ],
        "uses": [
            ("ATU Sligo projects", "Parts and enclosures for engineering and design projects at ATU Sligo. Upload the file and it comes to you by post."),
            ("Surf, bike and camping gear", "Mounts, clips and caps for kit that lives outdoors. PETG is the better choice for anything outside."),
            ("Replacement parts", "Knobs, brackets and covers that aren't sold any more. Find the model on Printables or MakerWorld and upload it."),
        ],
        "faq": [
            delivery_faq("Sligo"),
            postage_faq("Sligo"),
            ("Why order from Cork if I'm in Sligo?", "You get the price on screen straight away, without emails back and forth, and the postage is the same as anywhere else in Ireland."),
            collect_faq("Sligo"),
            FILES_FAQ,
            NOFILE_FAQ,
        ],
    },
    {
        "slug": "belfast",
        "place": "Belfast",
        "nav_name": "Belfast",
        "area_type": "City",
        "title": "3D Printing Belfast — Instant Price, Posted | 3D Please",
        "description": "3D printing for Belfast: upload your STL, 3MF, OBJ or STEP and see the price in seconds. Printed in Cork, posted to Belfast by An Post from €5, no customs.",
        "tag": "Printed in Cork · Posted to Belfast",
        "h1": "3D printing for Belfast,<br><em>posted to your door.</em>",
        "body": f"Upload your file and see the price in seconds. We print it in Cork and post it to any address in Belfast by An Post: {POST_SMALL} for small parts, {POST_LARGE} for bigger ones — the same as within the Republic.",
        "arrive_when": "A few working days later",
        "arrive": "Royal Mail delivers it in Belfast.",
        "postage_note": "An Post, same price in NI.",
        "intro_title": "Same postage as the Republic, no customs",
        "intro": [
            f"An Post charges the same to Northern Ireland as within the Republic, so postage is {POST_SMALL} for small parts and {POST_LARGE} for bigger ones. There's no customs form and nothing to pay on the doorstep. You see the full total, in euro, before you order.",
            "Standard prints are ready in 2–3 days, or the next day if you choose it (included for prints under 4 hours). We post it the day it's ready, and Royal Mail does the last leg, so it takes a little longer than within the Republic. If your file has a problem, we tell you before anything prints.",
        ],
        "uses": [
            ("Queen's, Ulster and Belfast Met projects", "Brackets, enclosures and models for course and final-year projects. Upload the file and it comes to you by post."),
            ("Fixes for flats and houses", "Replacement knobs, shelf pins, cable clips and appliance covers. Find the part as a free model on Printables or MakerWorld, upload it, and it arrives by post."),
            ("Prototypes and hobby parts", "Enclosures, mounts, drone and RC parts. Change the file and see the new price in seconds. PETG for anything that takes knocks or heat."),
        ],
        "faq": [
            ("How long does delivery to Belfast take?", NI_DELIVERY_FAQ[1]),
            ni_postage_faq("Belfast"),
            NI_CUSTOMS_FAQ,
            NI_PAY_FAQ,
            NI_POSTCODE_FAQ,
            collect_faq("Belfast"),
            FILES_FAQ,
        ],
    },
    {
        "slug": "northern-ireland",
        "place": "Northern Ireland",
        "nav_name": "Northern Ireland",
        "area_type": "AdministrativeArea",
        "title": "3D Printing Northern Ireland — Instant Price | 3D Please",
        "description": "3D printing for Northern Ireland: Belfast, Derry/Londonderry, Lisburn, Newry, Bangor and beyond. Upload your file, see the price in seconds, posted from €5.",
        "tag": "Printed in Cork · Posted across Northern Ireland",
        "h1": "3D printing for<br><em>Northern Ireland.</em>",
        "body": f"From Belfast to Derry/Londonderry, Newry to Enniskillen: upload your file and see the price in seconds. We print it in Cork and post it by An Post — {POST_SMALL} for small parts, {POST_LARGE} for bigger ones, the same as within the Republic.",
        "arrive_when": "A few working days later",
        "arrive": "Royal Mail delivers it to your door.",
        "postage_note": "An Post, same price in NI.",
        "intro_title": "One price to post, from Derry/Londonderry to Newry",
        "intro": [
            "Postage depends on the size of the parcel, not the address, and An Post charges the same to Northern Ireland as within the Republic. No customs form, nothing to pay on the doorstep, and you see the full total in euro before you order.",
            "Standard prints are ready in 2–3 days, or the next day if you choose it (included for prints under 4 hours). We post it the day it's ready, and Royal Mail does the last leg, so allow a little longer than within the Republic. If your file has a problem, we tell you before anything prints.",
        ],
        "uses": [
            ("Students and makers", "Project parts, enclosures and models for students at Queen's, Ulster University or a regional college. Upload the file from wherever you are and it comes to you by post."),
            ("Farm, workshop and machine parts", "Knobs, covers, cable guides and spacers for kit that's out of production. Not for safety-critical or load-bearing parts. PETG is better outdoors or near heat."),
            ("Replacement parts for the house", "Hooks, brackets, handles and caps that aren't sold any more. Find the model on Printables or MakerWorld and upload it."),
        ],
        "faq": [
            ("Which towns do you post to?", "All of Northern Ireland: Belfast, Derry/Londonderry, Lisburn, Newry, Bangor, Newtownabbey, Craigavon, Ballymena, Coleraine, Omagh, Enniskillen, Armagh and everywhere in between. The order form takes your BT postcode."),
            NI_DELIVERY_FAQ,
            ni_postage_faq(None),
            NI_CUSTOMS_FAQ,
            NI_PAY_FAQ,
            FILES_FAQ,
            NOFILE_FAQ,
        ],
    },
]

# ---------------------------------------------------------------- helpers
def page_url(p):
    return f"{SITE}/3d-printing-{p['slug']}"

def page_path(p):
    return f"/3d-printing-{p['slug']}"

def wa_link(place):
    where = "anywhere in Ireland" if place == "Ireland" else f"to {place}"
    text = f"Hi, I'd like a price for a 3D print posted {where}. Here's my file or link:"
    return "https://wa.me/353832059510?text=" + quote(text, safe="")

def esc(s):
    return html.escape(s, quote=True)

def strip_tags(s):
    import re
    return re.sub(r"<[^>]+>", "", s)

def jsonld(p):
    area = {"@type": p["area_type"], "name": p["place"]}
    data = [
        {
            "@context": "https://schema.org",
            "@type": "Service",
            "name": f"3D printing for {p['place']}",
            "serviceType": "3D printing",
            "url": page_url(p),
            "areaServed": area,
            "provider": {
                "@type": "LocalBusiness",
                "name": "3D Please",
                "url": SITE,
                "telephone": PHONE,
                "email": EMAIL,
                "image": f"{SITE}/og.png",
                "address": {"@type": "PostalAddress", "addressLocality": "Cork", "addressCountry": "IE"},
            },
            "offers": {
                "@type": "Offer",
                "priceCurrency": "EUR",
                "price": "6.00",
                "description": f"Prints from {PRICE_FROM}. An Post delivery {POST_SMALL} for small parts, {POST_LARGE} for bigger ones.",
            },
        },
        {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "3D Please", "item": f"{SITE}/"},
                {"@type": "ListItem", "position": 2, "name": f"3D printing {p['place']}", "item": page_url(p)},
            ],
        },
    ]
    return json.dumps(data, ensure_ascii=False, indent=2)

GTAG = """<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-JWLKQWBCTT"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-JWLKQWBCTT');
  // Contact clicks: WhatsApp and phone links anywhere on the page
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var h = a.getAttribute('href') || '';
    if (h.indexOf('wa.me/') !== -1) {
      var designer = h.indexOf('designer') !== -1;
      gtag('event', designer ? 'designer_referral_click' : 'whatsapp_click', { link_place: a.getAttribute('data-place') || 'page' });
    } else if (h.indexOf('tel:') === 0) {
      gtag('event', 'phone_click', { link_place: a.getAttribute('data-place') || 'page' });
    }
  }, true);
</script>"""

FAVICON = """<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%2318171a'/%3E%3Ctext x='16' y='22' font-family='-apple-system,BlinkMacSystemFont,system-ui,sans-serif' font-weight='900' font-size='14' fill='%23f6f3ed' text-anchor='middle'%3E3D%3C/text%3E%3C/svg%3E">"""

def area_links_html(current=None, cls="area-links"):
    items = []
    for p in PAGES:
        cur = ' aria-current="page"' if current and p["slug"] == current["slug"] else ""
        items.append(f'<a href="{page_path(p)}"{cur}>{esc(p["nav_name"])}</a>')
    items.append('<a href="/">Cork City (collect free)</a>')
    return f'<div class="{cls}">\n    ' + "\n    ".join(items) + "\n  </div>"

def footer_places():
    return '<details class="places"><summary>We deliver all over Ireland</summary><p><a href="/3d-printing-ireland">3D printing in Ireland</a> <a href="/3d-printing-county-cork">County Cork</a> <a href="/3d-printing-dublin">Dublin</a> <a href="/3d-printing-galway">Galway</a> <a href="/3d-printing-limerick">Limerick</a> <a href="/3d-printing-waterford">Waterford</a> <a href="/3d-printing-kilkenny">Kilkenny</a> <a href="/3d-printing-wexford">Wexford</a> <a href="/3d-printing-sligo">Sligo</a> <a href="/3d-printing-belfast">Belfast</a> <a href="/3d-printing-northern-ireland">Northern Ireland</a></p></details>'

def build_page(p):
    place = p["place"]
    to_place = "anywhere in Ireland" if place == "Ireland" else place
    uses = "\n".join(
        f"""    <div class="tile">
      <span class="tile-num">{i:02d}</span>
      <h3>{esc(t)}</h3>
      <p>{esc(b)}</p>
    </div>""" for i, (t, b) in enumerate(p["uses"], 1)
    )
    faq = "\n".join(
        f"""    <details>
      <summary>{esc(q)}</summary>
      <p>{a}</p>
    </details>""" for q, a in p["faq"]
    )
    reviews = "\n".join(
        f"""    <figure class="review">
      <span class="gs" role="img" aria-label="5 out of 5 stars">★★★★★</span>
      <blockquote>“{esc(t)}”</blockquote>
      <figcaption class="by"><img src="/google-g.png" width="18" height="18" alt="Google">{esc(n)}</figcaption>
    </figure>""" for t, n in REVIEWS
    )
    intro = "\n".join(f"    <p>{esc(x)}</p>" for x in p["intro"])
    arrive = "An Post usually delivers it to your door." if place == "Ireland" else f"An Post usually delivers it in {place}."
    arrive = p.get("arrive", arrive)
    arrive_when = p.get("arrive_when", "Working day after")
    postage_note = p.get("postage_note", "An Post, anywhere in Ireland.")
    crumb_name = f"3D printing {place}"
    collect_row = ('<div class="post-row"><div><b>Collect in Cork City</b><small>City centre, pickup agreed with you</small></div><span class="amt">Free</span></div>\n        '
                   if p.get("collect") else "")

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{esc(p['title'])}</title>
<meta name="description" content="{esc(p['description'])}">
<link rel="canonical" href="{page_url(p)}">
<meta property="og:title" content="{esc(p['title'])}">
<meta property="og:description" content="{esc(p['description'])}">
<meta property="og:url" content="{page_url(p)}">
<meta property="og:type" content="website">
<meta property="og:image" content="{SITE}/og-home.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">
{jsonld(p)}
</script>
{FAVICON}
<link rel="preload" href="/geist.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/area.css?v=4">
<link rel="stylesheet" href="/form.css?v=3">
<link rel="stylesheet" href="/start.css?v=1">

{GTAG}
</head>
<body class="area">

<nav class="calm">
  <a class="nav-brand" href="/" aria-label="3D Please — home">
    <img src="/logo.png" width="560" height="144" alt="3D Please" class="logo-img">
  </a>
  <div id="navlinks"><a class="nav-link" href="/#how">How it works</a><a class="nav-link" href="/#pricing">Pricing</a><a class="nav-link" href="/#delivery">Delivery</a><a class="nav-link" href="/idea">Photo to 3D</a><a class="nav-link" href="/#faq">FAQ</a></div>
  <a class="score" href="{GOOGLE_REVIEWS}" target="_blank" rel="noopener" aria-label="5.0 out of 5 on Google. Read our reviews"><img src="/google-g.png" width="16" height="16" alt="">5.0 <span class="gs" aria-hidden="true">★★★★★</span></a>
  <a class="nav-cta" href="{QUOTE_URL}">Instant quote</a>
  <button class="menu" type="button" aria-label="Menu" aria-controls="navlinks" aria-expanded="false" onclick="this.setAttribute('aria-expanded',this.parentNode.classList.toggle('open'))"><i></i><i></i></button>
</nav>

<div class="crumbs"><a href="/">3D Please</a><span>/</span>{esc(crumb_name)}</div>

<main>
<section class="opening" id="opening"><div class="stage w">
<div class="say"><h1>{p['h1']}</h1><p>{esc(p['body'])}</p></div>
<div class="show"><div class="float"><img id="ringStill" src="/ring.webp" width="1200" height="1000" alt="" fetchpriority="high"><canvas id="ring" width="600" height="500" tabindex="0" role="img" aria-label="A black fluted ring in 3D. Drag or use the arrow keys to turn it."></canvas></div><div class="ctl"><button type="button" id="ringTurn" aria-label="Turn the ring"><svg width="26" height="22" viewBox="0 0 30 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 17C4.8 16.3 1.8 14.3 1.8 11.6C1.8 8.3 7.7 5.6 15 5.6C22.3 5.6 28.2 8.3 28.2 11.6C28.2 14.8 22.9 17.3 16.1 17.6M19.2 14.2L15.6 17.6L19.2 20.7"/></svg>Drag to rotate</button></div></div>
<div class="act"><div class="choose"><label class="dropzone pick" id="dropzone" tabindex="0"><input type="file" id="fileInput" accept=".stl,.3mf,.obj,.step,.stp" multiple hidden><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><strong id="dzTitle">Choose your file</strong></label><span class="drag">or drop it here</span></div>
<p class="types">STL · 3MF · OBJ · STEP · Up to 25 MB</p><p class="dz-error" id="dzError" role="alert" hidden></p>
<div class="start-with"><p>No 3D file? Start with</p><div class="start3" role="group" aria-label="Start with a drawing, a photo or an idea"><a href="/idea?from=drawing" data-place="area-{p['slug']}-drawing" data-key="drawing">Drawing</a><a href="/idea" data-place="area-{p['slug']}-photo" data-key="photo">Photo</a><a href="/design" data-place="area-{p['slug']}-idea" data-key="idea">Idea</a></div></div>
<p class="nofl link">Only have a link? <a href="{wa_link(place)}" target="_blank" rel="noopener" data-place="area-{p['slug']}">Send it on WhatsApp</a></p></div>
</div><div class="veil" id="veil" hidden>Drop your 3D file here<span>.</span></div></section>

<section class="memory" id="story" aria-labelledby="story-t"><div class="still"><picture><source media="(min-width:701px)" srcset="/h-portrait.webp"><img src="/h-story.webp" loading="lazy" alt="A little girl recognises her drawing of Dad, now a real object on the table"></picture><picture class="first"><source media="(min-width:701px)" srcset="/h-sketch-portrait.webp"><img src="/h-sketch.webp" loading="lazy" alt="She finishes her crayon drawing of Dad"></picture></div>
<div class="tell"><div class="memento"><img src="/dad-drawing.webp" width="1000" height="840" loading="lazy" alt="Her drawing of Dad: crooked smile, messy hair, uneven legs"><canvas id="turned" width="600" height="600" role="img" aria-label="The same drawing as a 3D print"></canvas></div>
<div class="scrub" role="group" aria-label="Compare the drawing and the print"><button type="button" data-to="0" aria-pressed="true">Drawing</button><input type="range" id="along" min="0" max="100" value="0" aria-label="From drawing to print"><button type="button" data-to="100" aria-pressed="false">Print</button></div>
<h2 id="story-t">Just as<br>she drew him.</h2><p>{"At 10 cm, model included: from €17 collected or €22 delivered." if p.get("collect") else "At 10 cm, model included: from €22 delivered."}</p><a href="/idea?from=drawing" data-place="area-{p['slug']}-drawing">Start with a drawing<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 5.5 6.5 6.5-6.5 6.5"/></svg></a></div></section>

<section class="section">
  <div class="section-head">
    <div class="section-head-left">
      <h2 class="section-label">{"Collect or post" if p.get("collect") else "Delivery to " + esc(to_place)}.</h2>
    </div>
  </div>
  <div class="deliver">
    <ol class="timeline">
      <li><b>Today</b><br>Upload your file, see the price, order.</li>
      <li><b>Next day or 2–3 days</b><br>Your print is made and posted. Next day is included for prints under 4 hours.</li>
      <li><b>{esc(arrive_when)}</b><br>{esc(arrive)}</li>
    </ol>
    <div class="post-rows">
      {collect_row}<div class="post-row"><div><b>Small parcel</b><small>{esc(POST_SMALL_RULE.capitalize())}</small></div><span class="amt">{POST_SMALL}</span></div>
      <div class="post-row"><div><b>Bigger parcel</b><small>Anything larger or heavier</small></div><span class="amt">{POST_LARGE}</span></div>
    </div>
  </div>
</section>

<section class="section">
  <div class="section-head">
    <div class="section-head-left">
      <h2 class="section-label">{esc(p['intro_title'].rstrip('.'))}.</h2>
    </div>
  </div>
  <div class="prose">
{intro}
  </div>
</section>

<section class="section tint">
  <div class="section-head">
    <div class="section-head-left">
      <h2 class="section-label">What people get printed.</h2>
    </div>
    <p class="section-sub">PLA in white, black, natural, green, gold, pastel yellow and matte pink, mint green, ice blue and lavender purple. PETG in black and white. Flexible TPU in black and purple. Other colours and carbon fibre on request.</p>
  </div>
  <div class="cards3">
{uses}
  </div>
</section>

<section class="section">
  <div class="section-head">
    <div class="section-head-left">
      <h2 class="section-label">Prices.</h2>
    </div>
    <p class="section-sub">A guide. Upload your file for the exact price.</p>
  </div>
  <div class="price-strip">
    <div class="price-cell"><span class="stat-label">Small parts</span><b>€6–€12</b><small>Up to ~80 g. Brackets, clips, hooks.</small></div>
    <div class="price-cell"><span class="stat-label">Medium</span><b>€12–€24</b><small>80–200 g. Enclosures, prototypes.</small></div>
    <div class="price-cell"><span class="stat-label">Large</span><b>€24+</b><small>200 g and up. Models, assemblies.</small></div>
    <div class="price-cell"><span class="stat-label">Postage</span><b>{POST_SMALL} / {POST_LARGE}</b><small>{esc(postage_note)}</small></div>
  </div>
</section>

<section class="section">
  <div class="section-head">
    <div class="section-head-left">
      <h2 class="section-label">Printed by us.</h2>
    </div>
    <p class="section-sub">Real parts we've printed. No renders, no stock photos.</p>
  </div>
  <div class="gallery">
    <figure>
      <img src="/print-star-wheel.jpg" width="1200" height="1081" loading="lazy" alt="Large black star-shaped wheel with nine arms and a bolted hub">
      <figcaption>Star wheel with a bolt-pattern hub.</figcaption>
    </figure>
    <figure>
      <img src="/print-brackets.jpg" width="1200" height="900" loading="lazy" alt="Two black 3D-printed mounting brackets with bolt holes, showing fine layer lines">
      <figcaption>Mounting brackets, straight off the printer.</figcaption>
    </figure>
  </div>
</section>

<section class="section">
  <div class="section-head">
    <div class="section-head-left">
      <h2 class="section-label">From our customers.</h2>
    </div>
    <p class="section-sub">Straight from our Google reviews, word for word.</p>
  </div>
  <div class="rating-row">
    <img src="/google-g.png" width="44" height="44" alt="Google"><span class="rating-big">5.0</span>
    <span class="gs" role="img" aria-label="Rated 5 out of 5">★★★★★</span>
    <span class="rating-meta"><a href="{GOOGLE_REVIEWS}" target="_blank" rel="noopener">See our reviews on Google</a></span>
  </div>
  <div class="reviews-grid">
{reviews}
  </div>
</section>

<section class="section">
  <div class="section-head">
    <div class="section-head-left">
      <h2 class="section-label">Questions.</h2>
    </div>
    <p class="section-sub">Anything else? <a href="https://wa.me/353832059510" target="_blank" rel="noopener" data-place="area-{p['slug']}">Ask on WhatsApp</a> or call <a href="tel:{PHONE}" style="white-space:nowrap" data-place="area-{p['slug']}">{PHONE}</a>.</p>
  </div>
  <div class="faq">
{faq}
  </div>
</section>

<section class="section">
  <div class="section-head">
    <div class="section-head-left">
      <h2 class="section-label">We post all over Ireland.</h2>
    </div>
  </div>
  {area_links_html(p)}
</section>
</main>

<footer>
  <div class="footer-grid">
    <div>
      <a class="footer-brand-logo" href="/" aria-label="3D Please — home">
        <img src="/logo.png" width="560" height="144" alt="3D Please" class="logo-img logo-img-footer">
      </a>
      <p class="footer-tagline">Local 3D printing from Cork City, posted anywhere in Ireland. Prototypes, parts, custom objects.</p>
    </div>
    <div>
      <span class="footer-col-title">Order</span>
      <ul class="footer-links">
        <li><a href="{QUOTE_URL}">Instant quote</a></li>
        <li><a href="/pay">Where’s my order?</a></li>
        <li><a href="https://wa.me/353832059510" target="_blank" rel="noopener" data-place="area-{p['slug']}">WhatsApp</a></li>
        <li><a href="tel:{PHONE}" data-place="area-{p['slug']}">{PHONE}</a></li>
        <li><a href="mailto:{EMAIL}">{EMAIL}</a></li>
        <li><a href="https://www.instagram.com/3dplease/" target="_blank" rel="noopener">Instagram @3dplease</a></li>
      </ul>
    </div>
    <div>
      <span class="footer-col-title">Info</span>
      <ul class="footer-links">
        <li><a href="/#how">How it works</a></li>
        <li><a href="/#reviews">Reviews</a></li>
        <li><a href="/#pricing">Pricing</a></li>
        <li><a href="/#materials">Materials</a></li>
        <li><a href="/idea">Photo to 3D</a></li>
        <li><a href="/#faq">FAQ</a></li>
      </ul>
    </div>
  </div>
  {footer_places()}
  <div class="footer-bottom">
    <span class="footer-copy">© 2026 3D Please — Cork, Ireland</span>
  </div>
</footer>

<script src="/area.js?v=4"></script>
<script src="/story.js?v=1"></script>
<script src="/ring.js" defer></script>
</body>
</html>
"""

# ---------------------------------------------------------------- the "Photo to 3D" page (/idea)
IDEA_URL = f"{SITE}/idea"
IDEA_TITLE = "Photo to 3D model and print in Ireland | 3D Please"
IDEA_DESCRIPTION = ("Add a photo or describe your idea and get your own 3D model for €9. See it in 3D in minutes, "
                    "keep the file, or we print it in Cork and post it anywhere in Ireland.")

IDEA_STEPS = [
    ("Add a photo or describe it", "One or both. A pet, a person, a drawing, or something you have in mind."),
    ("See it in 3D", f"{MODEL_PRICE} gives you 6 versions, for one model or several. Turn each one around and download any of them."),
    ("Keep the file or print it", "Download the file, or get the exact print price and pay online."),
    ("It arrives at your door", "We print it in Cork and post it anywhere in Ireland, or you collect it."),
]
IDEA_GOOD = ["Pets, animals and people", "Drawings and sketches",
             "Ornaments, characters you made up and decorations", "One clear subject, good light, plain background"]
IDEA_NOT = ["Characters, logos or designs you don't own", "Weapons or parts for them",
            "Photos of people who haven't agreed"]
IDEA_FAQ = [
    ("What do I get for €9?",
     "6 versions, and the file (STL) of each one. Use them on one model or on several, from photos, drawings or ideas. They don't expire and nothing renews. Every version stays on your page. "
     "Printing is extra: you see the exact price before you decide."),
    ("Will it look exactly like my photo?",
     "It's a likeness, not a scan. Software builds the model from one picture, so small details and faces can change. "
     "That's why you get 6 versions."),
    ("Can I choose the size?",
     "Yes. Type the width, depth and height, up to 25 cm each, and change them again when you see your model. "
     "Those are the outside measurements. Holes and inside details follow your photo."),
    ("What if it doesn't work?",
     "A try that fails doesn't count as a version. If we can't make any model, you get your €9 back automatically. "
     "We don't refund models that were made but aren't to your taste."),
    ("Which colour is it?",
     "The model is a shape. You choose one colour when you order the print."),
    ("Can I cancel?",
     "We start as soon as you pay, because you ask us to. Once your model is ready, you can't cancel. "
     "This doesn't affect your rights if something is wrong with what we deliver."),
    ("What happens to my photo?",
     "Your browser makes it smaller and removes its location data. We send it to Meshy, the company whose software builds the model. "
     "Meshy may use photos and models to improve its service. We don't keep your photo. We keep the email you pay with, "
     "and your model so your link keeps working. Email hello@3dplease.ie to have them deleted."),
]

def idea_jsonld():
    data = [
        {
            "@context": "https://schema.org",
            "@type": "Service",
            "name": "Photo to 3D model",
            "serviceType": "3D modelling and printing",
            "url": IDEA_URL,
            "areaServed": {"@type": "Country", "name": "Ireland"},
            "provider": {
                "@type": "LocalBusiness",
                "name": "3D Please",
                "url": SITE,
                "telephone": PHONE,
                "email": EMAIL,
                "image": f"{SITE}/og.png",
                "address": {"@type": "PostalAddress", "addressLocality": "Cork", "addressCountry": "IE"},
            },
            "offers": {
                "@type": "Offer",
                "priceCurrency": "EUR",
                "price": "9.00",
                "description": "6 versions, for one 3D model or several, from photos, drawings or ideas, with the files. No expiry, no renewal. Printing is extra.",
            },
        },
        {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "3D Please", "item": f"{SITE}/"},
                {"@type": "ListItem", "position": 2, "name": "Photo to 3D", "item": IDEA_URL},
            ],
        },
    ]
    return json.dumps(data, ensure_ascii=False, indent=2)

IDEA_CSS = """
  .cards4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; padding: 0 var(--g); }
  .cards2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; padding: 0 var(--g); }
  .tile ul { list-style: none; display: grid; gap: 10px; }
  .tile li { font-size: 15px; line-height: 1.5; padding-left: 22px; position: relative; }
  .tile li::before { content: '✓'; position: absolute; left: 0; color: var(--accent-text); font-weight: 600; }
  .tile.no li::before { content: '×'; color: var(--muted-light); }
  .tile.no li { color: var(--muted); }
  .nav-link[aria-current="page"] { color: var(--ink); font-weight: 500; }
  [hidden] { display: none !important; }
  .m h2 { font-size: 22px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.25; margin-bottom: 16px; }
  .m-label { display: block; font-size: 14px; font-weight: 600; margin: 16px 0 6px; }
  .ba { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 22px 0 0; max-width: 560px; position: relative; } .ba figure { margin: 0; } .ba img { width: 100%; height: auto; aspect-ratio: 1; object-fit: cover; border-radius: 16px; display: block; } .ba figcaption { text-align: center; font-size: 14px; font-weight: 500; margin-top: 7px; }
  .ba::after { content: '→'; position: absolute; left: 50%; top: calc(50% - 14px); width: 36px; height: 36px; margin: -18px 0 0 -18px; border-radius: 50%; background: #fff; display: grid; place-items: center; font-size: 17px; box-shadow: 0 2px 10px rgba(0,0,0,.14); }
  .is-drawing .ba-photo, body:not(.is-drawing) .ba-drawing, .has-model .ba, .has-model .totals { display: none; }
  .totals { background: var(--tint, #f6f6f4); border-radius: 16px; padding: 18px 20px; margin-top: 20px; max-width: 560px; } .totals b { font-weight: 600; } .totals p { display: flex; justify-content: space-between; gap: 12px; margin-top: 9px; font-size: 15.5px; } .totals small { display: block; color: var(--muted); font-size: 14px; margin-top: 2px; }
  @media (max-width: 900px) { .hero { display: flex; flex-direction: column; gap: 0; } .hero-left { display: contents; } .hero-right { order: 2; margin-top: 20px; width: 100%; } .totals { order: 3; width: 100%; max-width: none; } .ba { width: 100%; max-width: none; margin-top: 16px; } .hero-tag, .crumbs { display: none; } .hero { padding-top: 18px; } .hero-title { font-size: clamp(30px, 9.2vw, 46px); margin: 0; } .hero-body { margin: 8px 0 0; font-size: 16px; line-height: 1.45; } .has-model .hero-title, .has-model .hero-body { display: none; } }
  .m-trace p { font-size: 14px; line-height: 1.45; color: var(--muted); margin-bottom: 10px; } .m-trace p b { color: var(--ink); }
  .m-trace canvas { display: block; width: 100%; height: auto; border-radius: 14px; border: 1px solid var(--border); touch-action: none; cursor: crosshair; }
  .m-trace-row { display: flex; justify-content: space-between; }
  .m-hint { font-size: 13px; color: var(--muted); margin-top: 6px; }
  .m-drop { display: flex; align-items: center; justify-content: center; gap: 14px; min-height: 108px; padding: 12px; text-align: center;
            border: 2px dashed #b9b9c0; border-radius: 14px; background: var(--surface); cursor: pointer; }
  .m-drop:hover, .m-drop.drag { border-color: var(--accent); background: var(--accent-wash); }
  .m-drop img { width: 84px; height: 84px; object-fit: cover; border-radius: 10px; }
  .m-drop b { display: block; font-size: 15px; font-weight: 600; } .m-drop small { font-size: 13px; color: var(--muted); }
  .m-drop input { position: absolute; opacity: 0; width: 1px; height: 1px; }
  .m textarea, .m input[type=email] { width: 100%; font: inherit; font-size: 16px; color: var(--ink); background: var(--paper); padding: 12px 14px;
            border: 1px solid #8e8e98; border-radius: 12px; resize: vertical; }
  .m-check { display: flex; gap: 10px; align-items: flex-start; font-size: 13.5px; line-height: 1.45; margin-top: 12px; cursor: pointer; }
  .m-check input { width: 20px; height: 20px; margin: 0; flex: none; accent-color: var(--ink); }
  .m button { font-family: inherit; cursor: pointer; }
  .m .btn-primary, .m .btn-secondary { width: 100%; min-height: 50px; justify-content: center; border-radius: 999px; font-size: 15px; margin-top: 10px; }
  .m .btn-primary { border: 0; } .m .btn-primary:disabled { opacity: 0.55; cursor: default; }
  .m-text { background: none; border: 0; min-height: 44px; padding: 0 4px; font-size: 14px; text-decoration: underline; color: var(--ink); }
  .m :focus-visible, .m-drop:focus-within { outline: 3px solid var(--accent); outline-offset: 2px; }
  .m-price { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-top: 18px; padding: 14px 16px; border-radius: 14px; background: var(--paper-warm); }
  .m-price b { font-size: 15px; font-weight: 600; } .m-price small { display: block; font-size: 13px; color: var(--muted); } .m-price strong { font-size: 26px; letter-spacing: -0.03em; }
  .m-error { margin-top: 14px; padding: 12px 14px; border-radius: 12px; background: var(--accent-soft); color: #8f2c00; font-size: 14px; line-height: 1.45; }
  .m-bar { height: 8px; border-radius: 8px; background: var(--border-soft); overflow: hidden; margin: 18px 0; } .m-bar i { display: block; height: 100%; width: 5%; background: var(--accent); transition: width 0.6s; }
  .m-view { height: 340px; border-radius: 16px; background: var(--paper-warm); overflow: hidden; touch-action: none; cursor: grab; } .m-view canvas { display: block; }
  .m-print { margin-top: 10px; padding: 16px; border-radius: 14px; border: 1px solid #e6e6e7; } .m-print > b { font-size: 15px; font-weight: 600; } .m-print small { display: block; font-size: 13px; line-height: 1.45; color: #646467; }
  .m-long { display: flex; justify-content: space-between; align-items: baseline; margin-top: 14px; font-size: 15px; } .m-long output { font-size: 20px; font-weight: 600; letter-spacing: -.03em; }
  #m-long { appearance: none; -webkit-appearance: none; display: block; width: 100%; height: 40px; margin: 0; background: none; cursor: pointer; touch-action: pan-y; } #m-long::-webkit-slider-runnable-track { height: 3px; border-radius: 3px; background: linear-gradient(to right, #1d1d1e var(--at, 25%), #d4d4d6 var(--at, 25%)); } #m-long::-webkit-slider-thumb { -webkit-appearance: none; width: 24px; height: 24px; margin-top: -10.5px; border: 0; border-radius: 50%; background: #0b0b0c; } #m-long::-moz-range-track { height: 3px; background: #d4d4d6; } #m-long::-moz-range-thumb { width: 24px; height: 24px; border: 0; border-radius: 50%; background: #0b0b0c; }
  .m-print p { display: flex; justify-content: space-between; gap: 12px; font-size: 15px; margin: 4px 0; } .m-print p b { font-weight: 600; white-space: nowrap; } .m-print p + small { margin-top: 10px; }
  .m-print details { margin-top: 12px; border-top: 1px solid #ececed; } .m-print summary { padding: 13px 0 11px; font-size: 14.5px; cursor: pointer; } .m-print details small { margin: 8px 0 0; }
  .m-cm { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .m-cm input { width: 100%; min-height: 46px; font: inherit; font-size: 16px; text-align: center; color: var(--ink); background: var(--paper); border: 1px solid #8a8a93; border-radius: 12px; }
  .m-cm span { display: block; text-align: center; font-size: 12px; color: var(--muted); margin-top: 4px; } .m-label small { font-weight: 400; font-size: 13px; color: var(--muted); }
  .m-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-bottom: 10px; }
  .m-row button { min-height: 44px; border-radius: 12px; border: 1px solid #c4c4cb; background: var(--paper); color: var(--ink); font-size: 14px; font-weight: 500; }
  .m-row button[aria-pressed=true] { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  .m-row button:disabled { color: var(--muted-light); border-style: dashed; cursor: default; }
  .has-model .hero-stats, .has-model .hero-cta-row { display: none; }
  @media (max-width: 1100px) { .cards4 { grid-template-columns: repeat(2, 1fr); } }
  @media (max-width: 900px) {
    .cards4, .cards2 { grid-template-columns: 1fr; padding-left: 20px; padding-right: 20px; }
    .hero-stats { display: none; } .hero { gap: 20px; }
    .has-model .hero-left { display: none; }
  }
  @media (prefers-reduced-motion: reduce) { .m-bar i { transition: none; } }
"""

def build_idea_page():
    steps = "\n".join(
        f"""    <div class="tile">
      <span class="tile-num">{i:02d}</span>
      <h3>{esc(t)}</h3>
      <p>{esc(b)}</p>
    </div>""" for i, (t, b) in enumerate(IDEA_STEPS, 1)
    )
    good = "\n".join(f"        <li>{esc(x)}</li>" for x in IDEA_GOOD)
    bad = "\n".join(f"        <li>{esc(x)}</li>" for x in IDEA_NOT)
    faq = "\n".join(
        f"""    <details{' id="photo-privacy"' if 'photo?' in q and 'happens' in q else ''}>
      <summary>{esc(q)}</summary>
      <p>{esc(a)}</p>
    </details>""" for q, a in IDEA_FAQ
    )
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="referrer" content="strict-origin">
<title>{esc(IDEA_TITLE)}</title>
<meta name="description" content="{esc(IDEA_DESCRIPTION)}">
<link rel="canonical" href="{IDEA_URL}">
<meta property="og:title" content="{esc(IDEA_TITLE)}">
<meta property="og:description" content="{esc(IDEA_DESCRIPTION)}">
<meta property="og:url" content="{IDEA_URL}">
<meta property="og:type" content="website">
<meta property="og:image" content="{SITE}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">
{idea_jsonld()}
</script>
{FAVICON}
<link rel="preload" href="/geist.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/area.css?v=4">
<link rel="stylesheet" href="/form.css?v=3">
<link rel="stylesheet" href="/start.css?v=1">
<style>{IDEA_CSS}</style>

{GTAG.replace("gtag('config', 'G-JWLKQWBCTT');", "gtag('config', 'G-JWLKQWBCTT', {page_location: location.origin + location.pathname});   // never send a customer's private link to Analytics")}
</head>
<body>

<nav>
  <a class="nav-brand" href="/" aria-label="3D Please — home">
    <img src="/logo.png" width="560" height="144" alt="3D Please" class="logo-img">
  </a>
  <div id="navlinks"><a class="nav-link" href="/#how">How it works</a><a class="nav-link" href="/#pricing">Pricing</a><a class="nav-link" href="/#delivery">Delivery</a><a class="nav-link" href="/idea" aria-current="page">Photo to 3D</a><a class="nav-link" href="/#faq">FAQ</a></div>
  <a class="score" href="{GOOGLE_REVIEWS}" target="_blank" rel="noopener" aria-label="5.0 out of 5 on Google. Read our reviews"><img src="/google-g.png" width="16" height="16" alt="">5.0 <span class="gs" aria-hidden="true">★★★★★</span></a>
  <a class="nav-cta" href="{QUOTE_URL}">Instant quote</a>
  <button class="menu" type="button" aria-label="Menu" aria-controls="navlinks" aria-expanded="false" onclick="this.setAttribute('aria-expanded',this.parentNode.classList.toggle('open'))"><i></i><i></i></button>
</nav>

<div class="crumbs"><a href="/">3D Please</a><span>/</span>Photo to 3D</div>

<script>if(new URLSearchParams(location.search).get('from')==='drawing')document.body.classList.add('is-drawing')</script>
<section class="hero">
  <div class="hero-left">
    <div class="hero-tag">No file needed</div>
    <h1 class="hero-title">Your photo or idea, <em style="white-space:nowrap">in 3D.</em></h1>
    <p class="hero-body">Add a photo, describe it, or both. See your model in 3D in minutes. Keep the file, or we print it and post it to you.</p>
    <div class="ba ba-drawing"><figure><img src="/h-match-a.webp" width="360" height="360" alt="A child's crayon drawing of Dad"><figcaption>The drawing</figcaption></figure><figure><img src="/h-match-b.webp" width="720" height="720" alt="The same figure as a 3D print"><figcaption>The print</figcaption></figure></div>
    <div class="ba ba-photo"><figure><img src="/h-dog-a.webp" width="360" height="360" alt="A photo of a scruffy terrier"><figcaption>The photo</figcaption></figure><figure><img src="/h-dog-b.webp" width="720" height="720" alt="The same dog as a 3D print"><figcaption>The print</figcaption></figure></div>
    <script>(function(){{var n={{match:'Dad',cat:'a three-legged cat',dino:'a long-necked dinosaur',house:'a leaning house',bird:'a bird with big feet',star:'a lopsided star',dog:'a scruffy terrier',catphoto:'a sleeping cat',cottage:'a thatched cottage',boot:'an old walking boot'}},q=new URLSearchParams(location.search),x=q.get('ex');try{{if(x)sessionStorage.setItem('3dp-ex',x);else if(q.get('cancelled'))x=sessionStorage.getItem('3dp-ex')}}catch(e){{}}if(!Object.prototype.hasOwnProperty.call(n,x))return;var d=/^(match|cat|dino|house|bird|star)$/.test(x),im=document.querySelectorAll(d?'.ba-drawing img':'.ba-photo img');im[0].src='/h-'+x+'-a.webp';im[0].alt=(d?'A child\\'s drawing of ':'A photo of ')+n[x];im[1].src='/h-'+x+'-b.webp';im[1].alt=n[x]+', as a 3D print'}})()</script>
  </div>

  <aside class="hero-right">
    <div class="card m">
      <form id="m-form" novalidate>
        <h2 id="m-form-title">Start here</h2>
        <span class="m-label" id="m-photo-label" style="margin-top:0">Photo</span>
        <label class="m-drop" id="m-drop"><img id="m-thumb" alt="Your photo" hidden><span><b id="m-drop-title">Add a photo</b><small id="m-drop-sub">Good light, the whole thing in view, plain background</small></span><input type="file" id="m-file" accept="image/*" aria-labelledby="m-photo-label m-drop-title"></label>
        <div class="m-trace" id="m-trace" hidden>
          <p><b>Draw around the figure</b> with your finger. Everything outside the line is left out.</p>
          <canvas id="m-trace-canvas" aria-label="Your drawing. Draw a line around the figure."></canvas>
          <button type="button" class="btn-primary" id="m-trace-use" disabled>Use this figure</button>
          <div class="m-trace-row"><button type="button" class="m-text" id="m-trace-all">Use the whole drawing</button><button type="button" class="m-text" id="m-trace-cancel">Change photo</button></div>
        </div>
        <p class="m-hint" id="m-to-drawing">Is it a child&#x27;s drawing? <a href="/idea?from=drawing">Start here instead</a></p>
        <button type="button" class="m-text" id="m-remove" hidden>Remove photo</button>
        <div id="m-describe"><label class="m-label" for="m-text">Describe it</label>
        <textarea id="m-text" rows="3" maxlength="600" placeholder="Changes to the photo, like: wearing a Santa hat. No photo? Describe the whole thing."></textarea></div>
        <label class="m-check" id="m-permission-row" hidden><input type="checkbox" id="m-permission"><span id="m-permission-text">The photo is mine to use, and anyone in it has agreed. <a href="#photo-privacy">What happens to it?</a></span></label>
        <div id="m-pay-fields">
          <input type="text" id="m-website" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">
          <div class="m-price"><span><b>6 versions</b><small>For one model or several. No expiry, no renewal. The files are yours.</small></span><strong>{MODEL_PRICE}</strong></div>
          <div class="m-print"><b>Want it printed too?</b><small>Optional. Decide when you&#x27;ve seen your model.</small>
            <label class="m-long" for="m-long"><span>Longest side</span><output id="m-long-out" for="m-long">10 cm</output></label>
            <input type="range" id="m-long" min="5" max="25" step="1" value="10">
            <p><span>Model and print, delivered</span><b id="m-est-post">from €22</b></p><p><span>Model and print, collected</span><b id="m-est-collect">from €17</b></p>
            <small>It depends on the size and shape: slim figures cost less, chunky ones more. You see the exact price before you order the print.</small>
            <details id="m-size-first"><summary>Set the width, depth and height</summary><div class="m-cm" role="group" aria-label="Exact size in cm"><label><input type="text" inputmode="decimal" id="m-want-0" maxlength="6" autocomplete="off"><span>Width</span></label><label><input type="text" inputmode="decimal" id="m-want-1" maxlength="6" autocomplete="off"><span>Depth</span></label><label><input type="text" inputmode="decimal" id="m-want-2" maxlength="6" autocomplete="off"><span>Height</span></label></div><small>In cm, up to 25 a side. Fill in one and the rest follows, or all three.</small></details></div>
        </div>
        <button type="submit" class="btn-primary" id="m-go">Make my model · {MODEL_PRICE}</button>
        <button type="button" class="btn-secondary" id="m-back" hidden>Back to my models</button>
        <button type="button" class="m-text" id="m-find-open">Already paid? Find my models</button>
      </form>

      <form id="m-find" novalidate hidden>
        <h2>Find my models</h2>
        <p class="m-hint">Your models and unused versions are saved. Type the email you paid with and we'll send you the link.</p>
        <label class="m-label" for="m-find-email">Email</label>
        <input type="email" id="m-find-email" autocomplete="email" inputmode="email" maxlength="200">
        <button type="submit" class="btn-primary" id="m-find-go">Send me the link</button>
        <button type="button" class="btn-secondary" id="m-find-back">Back</button>
        <p class="m-hint" id="m-find-done" role="status" hidden></p>
      </form>

      <div id="m-work" aria-live="polite" hidden>
        <h2 id="m-work-title">Building your 3D model…</h2>
        <p class="m-hint">This usually takes a minute or two. You can close this page: your model will be here when you come back.</p>
        <div class="m-bar"><i id="m-bar"></i></div>
      </div>

      <div id="m-model" hidden>
        <h2>Your model</h2>
        <div class="m-row" id="m-tabs" role="group" aria-label="Versions"></div>
        <div class="m-view" id="m-view" role="img" aria-label="Your model in 3D. Drag to turn it."></div>
        <p class="m-hint">Drag to turn it.</p>
        <span class="m-label" id="m-mm-label">Size in cm</span>
        <div class="m-cm" role="group" aria-labelledby="m-mm-label"><label><input type="text" inputmode="decimal" id="m-mm-0" maxlength="6" autocomplete="off"><span>Width</span></label><label><input type="text" inputmode="decimal" id="m-mm-1" maxlength="6" autocomplete="off"><span>Depth</span></label><label><input type="text" inputmode="decimal" id="m-mm-2" maxlength="6" autocomplete="off"><span>Height</span></label></div>
        <button type="button" class="m-text" id="m-keep" aria-pressed="true"></button>
        <button type="button" class="btn-primary" id="m-print">Print it for me: see the price</button>
        <button type="button" class="btn-secondary" id="m-download">Download the file (STL)</button>
        <button type="button" class="btn-secondary" id="m-again">Try again</button>
      </div>

      <div id="m-done" hidden>
        <h2 id="m-done-title"></h2>
        <p class="m-hint" id="m-done-text" style="font-size:15px"></p>
        <a class="btn-primary" href="/idea" style="margin-top:18px">Start a new model</a>
        <a class="btn-secondary" href="https://wa.me/353832059510" target="_blank" rel="noopener" data-place="idea-help">Message us on WhatsApp</a>
      </div>
      <p class="m-error" id="m-error" role="alert" hidden></p>
      <p class="card-note" id="m-link-note" hidden>Saved. Come back any time from this device, or with the link in your receipt email.</p>
      <noscript><p class="m-error">Turn on JavaScript to make your model here.</p></noscript>
    </div>
  </aside>
</section>

<section class="section">
  <div class="section-head">
    <div class="section-head-left">
      <span class="section-num">01</span>
      <h2 class="section-label">How it works.</h2>
    </div>
    <p class="section-sub">You see your model before you decide to print it.</p>
  </div>
  <div class="cards4">
{steps}
  </div>
</section>

<section class="section tint">
  <div class="section-head">
    <div class="section-head-left">
      <span class="section-num">02</span>
      <h2 class="section-label">What works well.</h2>
    </div>
  </div>
  <div class="cards2">
    <div class="tile">
      <h3>Good for</h3>
      <ul>
{good}
      </ul>
    </div>
    <div class="tile no">
      <h3>Not for</h3>
      <ul>
{bad}
      </ul>
    </div>
  </div>
</section>

<section class="section">
  <div class="section-head">
    <div class="section-head-left">
      <span class="section-num">03</span>
      <h2 class="section-label">Questions.</h2>
    </div>
    <p class="section-sub">Anything else? <a href="https://wa.me/353832059510" target="_blank" rel="noopener" data-place="idea-faq">Ask on WhatsApp</a>.</p>
  </div>
  <div class="faq">
{faq}
  </div>
</section>

<footer>
  <div class="footer-grid">
    <div>
      <a class="footer-brand-logo" href="/" aria-label="3D Please — home">
        <img src="/logo.png" width="560" height="144" alt="3D Please" class="logo-img logo-img-footer">
      </a>
      <p class="footer-tagline">Local 3D printing from Cork City, posted anywhere in Ireland. Prototypes, parts, custom objects.</p>
    </div>
    <div>
      <span class="footer-col-title">Order</span>
      <ul class="footer-links">
        <li><a href="{QUOTE_URL}">Instant quote</a></li>
        <li><a href="/pay">Where’s my order?</a></li>
        <li><a href="https://wa.me/353832059510" target="_blank" rel="noopener" data-place="idea-footer">WhatsApp</a></li>
        <li><a href="tel:{PHONE}" data-place="idea-footer">{PHONE}</a></li>
        <li><a href="mailto:{EMAIL}">{EMAIL}</a></li>
        <li><a href="https://www.instagram.com/3dplease/" target="_blank" rel="noopener">Instagram @3dplease</a></li>
      </ul>
    </div>
    <div>
      <span class="footer-col-title">Info</span>
      <ul class="footer-links">
        <li><a href="/#how">How it works</a></li>
        <li><a href="/#reviews">Reviews</a></li>
        <li><a href="/#pricing">Pricing</a></li>
        <li><a href="/#materials">Materials</a></li>
        <li><a href="/idea">Photo to 3D</a></li>
        <li><a href="/#faq">FAQ</a></li>
      </ul>
    </div>
  </div>
  {footer_places()}
  <div class="footer-bottom">
    <span class="footer-copy">© 2026 3D Please — Cork, Ireland</span>
  </div>
</footer>

<script type="importmap">
{{ "imports": {{
  "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
  "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
}} }}
</script>
<script type="module" src="/idea.js?v=10"></script>
</body>
</html>
"""

def build_sitemap():
    urls = [(f"{SITE}/", "1.0")] + [(page_url(p), "0.8") for p in PAGES] + [(IDEA_URL, "0.7")]
    rows = "\n".join(
        f"  <url>\n    <loc>{u}</loc>\n    <lastmod>{TODAY}</lastmod>\n    <priority>{pr}</priority>\n  </url>"
        for u, pr in urls
    )
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{rows}\n</urlset>\n'

ROBOTS = f"""User-agent: *
Allow: /

Sitemap: {SITE}/sitemap.xml
"""

if __name__ == "__main__":
    root = Path(__file__).resolve().parent
    for p in PAGES:
        out = root / f"3d-printing-{p['slug']}.html"
        out.write_text(build_page(p), encoding="utf-8")
        print("wrote", out.name)
    (root / "idea.html").write_text(build_idea_page(), encoding="utf-8")
    print("wrote idea.html")
    (root / "sitemap.xml").write_text(build_sitemap(), encoding="utf-8")
    (root / "robots.txt").write_text(ROBOTS, encoding="utf-8")
    print("wrote sitemap.xml, robots.txt")
