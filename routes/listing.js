const express = require("express");
const router = express.Router();
const Listing = require("../models/listing.js");
const ExpressError = require("../utils/ExpressError.js");
const wrapAsync = require("../utils/wrapAsync.js");
const{listingSchema,reviewSchema} = require("../joiSchema.js");
const {isLoggedIn,isOwner,validateListing}= require("../middleware.js");
const multer = require("multer");
const {storage} = require("../cloudConfig.js")
const upload = multer({storage});

const listingController = require("../controllers/listings.js");


//index route:
router.get("/",wrapAsync(listingController.index));

//New route:
router.get("/new",isLoggedIn,listingController.renderNewForm);

//create route:
router.post("/",
    isLoggedIn,
    upload.single("listing[image]"),
    validateListing,
    wrapAsync(listingController.createListing)
    );

//edit route:
router.get("/:id/edit",
    isLoggedIn,
    isOwner,
    wrapAsync(listingController.renderEditForm));

//Update Route:
router.put("/:id",
    isLoggedIn,
    isOwner,
    upload.single("listing[image]"),
    validateListing,
    wrapAsync(listingController.updateListing));

//show rote:
router.get("/:id",wrapAsync(listingController.showListing));

//delete:
router.delete("/:id",
    isLoggedIn,
    isOwner,
    wrapAsync(listingController.destroyListing));

module.exports = router;
