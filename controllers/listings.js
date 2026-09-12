const { Query } = require("mongoose");
const Listing = require("../models/listing");
const mbxGeocoding = require('@mapbox/mapbox-sdk/services/geocoding');
const mapToken = process.env.MAP_TOKEN;
const geocodingClient = mbxGeocoding({ accessToken: mapToken });
const Fuse = require("fuse.js");

//index 
module.exports.index = async(req,res)=>{
    //for filters
    if(req.query.category){
        const allListings = await Listing.find({
            category:req.query.category
        })
        res.render("listings/index",{allListings});
    }
    //for search:    
    else if (req.query.search) {
        const search = req.query.search.trim();

        // First: normal partial search
        const exactResults = await Listing.find({
            $or: [
                { location: { $regex: search, $options: "i" } },
                { country: { $regex: search, $options: "i" } },
                { title: { $regex: search, $options: "i" } },
                { description: { $regex: search, $options: "i" } },
                { category: { $regex: search, $options: "i" } }
            ]
        });
        // If normal search found something, show those
        if (exactResults.length > 0) {
            return res.render("listings/index", {
                allListings: exactResults
            });
        }
        // If nothing found, use fuzzy search
        const listings = await Listing.find({});
        const fuse = new Fuse(listings, {
            keys: [
                "location",
                "country",
                "title",
                "description",
                "category"
            ],
            threshold: 0.3
        });
        const results = fuse.search(search);
        const allListings = results.map(result => result.item);
        res.render("listings/index", { allListings });
    }
    //for all listings:
    else{
        const allListings= await Listing.find({});
        res.render("listings/index",{allListings});//no need to write .ejs and / before listings
    }   
};

//New 
module.exports.renderNewForm = (req,res)=>{
    console.log(req.user);
    res.render("listings/new");
}

//show :
module.exports.showListing = async(req,res)=>{
    let {id}=req.params;
    const listing=await Listing.findById(id)
    .populate({
        path:"reviews",
        populate:{
            path:"author",
        },
    })
    .populate("owner");
    if(!listing){
        req.flash("error","Listing you requested for does not exist!");
        return res.redirect("/listings");
    }
    console.log(listing);
    res.render("listings/show",{listing});
}

//create
module.exports.createListing = async (req, res) => {
    let listing = req.body.listing;//shot cut(accesing the listing object which created in new.ejs file)

    //geocoding:
    let response = await geocodingClient
        .forwardGeocode({
            query: `${req.body.listing.location}, ${req.body.listing.country}`,
            limit:1,
        })
        .send()
    
    //image:
    let url = req.file.path;
    let filename = req.file.filename;

    const newListing= new Listing(req.body.listing);
    console.log("Before save:", newListing);
    newListing.owner = req.user._id;
    newListing.image = {url, filename};
    newListing.geometry = response.body.features[0].geometry;

    await newListing.save();
    console.log("After save:", newListing);
    req.flash("success","New listing created!");
    res.redirect("/listings");
}

//edit
module.exports.renderEditForm = async(req,res)=>{
    let {id}=req.params;
    const listing=await Listing.findById(id);
    if(!listing){
        req.flash("error","Listing you requested for does not exist!");
        res.redirect("/listings");
    }
    //preview of image:
    let originalImageUrl = listing.image.url;
    originalImageUrl = originalImageUrl.replace("/upload","/upload/,w_250")
    return res.render("listings/edit",{listing, originalImageUrl});
}

//Update :
module.exports.updateListing = async(req,res)=>{
    let { id } = req.params;

    // Convert the edited location into new map coordinates
    let response = await geocodingClient
        .forwardGeocode({
            query: `${req.body.listing.location}, ${req.body.listing.country}`,
            limit: 1,
        })
        .send();

    // Update listing information and its new map location
    let listing = await Listing.findByIdAndUpdate(id, {
        ...req.body.listing,
        geometry: response.body.features[0].geometry,
    }); ///here we direct send the update value to mongoose with id after deconstruction of req.body

    if(typeof req.file != "undefined"){
        let url = req.file.path;
        let filename = req.file.filename;
        listing.image = {url,filename};
        await listing.save();
    }
    req.flash("success","Listing Updated!");
    
    res.redirect(`/listings/${id}`);
}


//delete:
module.exports.destroyListing = async(req,res)=>{
    let{id}=req.params;
    let deletedListing = await Listing.findByIdAndDelete(id);
    console.log(deletedListing);
    req.flash("success","Listing Deleted!");
    res.redirect("/listings");
}
