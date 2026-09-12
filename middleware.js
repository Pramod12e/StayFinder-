const Listing = require("./models/listing");
const Review = require("./models/review");
const ExpressError = require("./utils/ExpressError.js");
const{listingSchema,reviewSchema} = require("./joiSchema.js");

module.exports. validateListing = (req,res,next)=>{
    let result =listingSchema.validate(req.body);
    console.log(result);
    if(result.error){
        let errMsg = result.error.details.map((el)=>el.message).join(",");
        throw new ExpressError(400,errMsg);
    }else{
        next();
    }
};

module.exports. validateReview = (req,res,next)=>{
    let result =reviewSchema.validate(req.body);
    console.log(result);
    if(result.error){
        let errMsg = result.error.details.map((el)=>el.message).join(",");
        throw new ExpressError(400,errMsg);
    }else{
        next();
    }
};


module.exports.isLoggedIn = (req,res,next)=>{
    if(!req.isAuthenticated()){
        // For protected pages, reopen the same page after login.
        if (req.method === "GET") {
            req.session.redirectUrl = req.originalUrl;
        } 
        // For create, edit, or delete actions, return to the previous page.
        else {
            req.session.redirectUrl = req.get("Referer") || "/listings";
        }
        req.flash("error","you must loged in to create listing");
        return res.redirect("/login");
    }
    next();
};

module.exports.saveRedirectUrl = (req, res, next)=>{
    if( req.session.redirectUrl){
        res.locals.redirectUrl =  req.session.redirectUrl;
    }
    next();
}

module.exports.isOwner = async(req,res,next)=>{
    let {id}=req.params;
    let listing = await Listing.findById(id);
    if(! listing.owner._id.equals(res.locals.currUser._id)){
        req.flash("error","you are not the owner of this listing");
        return res.redirect(`/listings/${id}`);
    }
    next();
}
module.exports.isReviewAuthor = async(req,res,next)=>{
    let {id,reviewId}=req.params;
    let review = await Review.findById(reviewId);
    if(! review.author._id.equals(res.locals.currUser._id)){
        req.flash("error","you are not the author of this listing");
        return res.redirect(`/listings/${id}`);
    }
    next();
}
