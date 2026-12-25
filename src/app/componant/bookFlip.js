"use client";
import { useState, useEffect } from "react";
import { setLanguage, setTranslations } from "../../lib/slices/languageSlice";
import { useDispatch, useSelector } from "react-redux";
import { loadTranslations } from "../../utils/loadTranslations";
import AOS from "aos";
import "aos/dist/aos.css";
import FlipBookItem from "./bookFlip/FlipBookItem";
import { getPageBackground, getProjectsImage, getProjectsLinkes } from "./bookFlip/helpers";
import { motion } from 'framer-motion';

const BookFlip = () => {
    const dispatch = useDispatch();
    const currentLanguage = useSelector((state) => state.language.currentLanguage);
    const { translations } = useSelector((state) => state.language);

    const [isClient, setIsClient] = useState(false);
    const [pages, setPages] = useState({
        div1: 0,
        div2: 0,
        div3: 0,
        div4: 0,
        div5: 0,
        div6: 0,
        div7: 0,
        div8: 0,
        div9: 0,
        div10: 0,
        div11: 0,
        div12: 0,
    });

    const isRTL = currentLanguage !== "en";

    useEffect(() => {
        const fetchTranslations = async () => {
            const languageFromLocal = localStorage.getItem("language") || "en";
            const translations = await loadTranslations(languageFromLocal);
            dispatch(setLanguage(languageFromLocal));
            dispatch(setTranslations(translations));
        };
        fetchTranslations();
    }, [dispatch]);

    useEffect(() => {
        if (typeof window !== "undefined") {
            setIsClient(true);
        }
    }, []);

    useEffect(() => {
        if (isClient) {
            AOS.init({ duration: 500 });
            return () => AOS.refresh();
        }
    }, [isClient]);

    const totalPages = 6;

    const flipNext = (id) => {
        setPages((prevPages) => {
            const newPage = prevPages[id] < totalPages ? prevPages[id] + 1 : 0;

            // console.log(newPage)
            return { ...prevPages, [id]: newPage };
        });
    };

    const flipPrev = (id) => {
        setPages((prevPages) => {
            const newPage = prevPages[id] > 0 ? prevPages[id] - 1 : 0;

            // console.log(newPage)

            return { ...prevPages, [id]: newPage };
        });
    };




    const projectContent = [
        {
            countPage: [1, 2, 3, 4, 5],
            id: "div1",
            SiteDefinition: {
                Title: translations?.SiteDefinition?.Title || "Default Title",
                Description: translations?.SiteDefinition?.Description || "Default Description",
            },
            ImportantPoints: {
                Title: translations?.ImportantPoints?.Title || "Default Title",
                ControlPanel: translations?.ImportantPoints?.ControlPanel || "Default Control Panel",
                ProductManagement: translations?.ImportantPoints?.ProductManagement || "Default Product Management",
                OrderManagement: translations?.ImportantPoints?.OrderManagement || "Default Order Management",
                ShoppingCart: translations?.ImportantPoints?.ShoppingCart || "Default Shopping Cart",
                Support: translations?.ImportantPoints?.Support || "Default Support",
                OrderForm: translations?.ImportantPoints?.OrderForm || "Default Order Form",
                DetailsPage: translations?.ImportantPoints?.DetailsPage || "Default Details Page",
            },
            ProjectDetails: {
                Title: translations?.ProjectDetails?.Title || "Default Title",
                Description: translations?.ProjectDetails?.Description || "Default Description",
                Technologies: {
                    _1: translations?.ProjectDetails?.Technologies._1,
                    _2: translations?.ProjectDetails?.Technologies._2,
                    _3: translations?.ProjectDetails?.Technologies._3,
                    _4: translations?.ProjectDetails?.Technologies._4,
                    _5: translations?.ProjectDetails?.Technologies._5,
                },
                ProjectImages: {
                    Title1: translations?.ProjectDetails?.ProjectImages?.Title1 || "Default Title",
                    Link1: translations?.ProjectDetails?.ProjectImages?.Link1 || "Default Link1",
                    Link2: translations?.ProjectDetails?.ProjectImages?.Link2 || "Default Link2",
                    Link3: translations?.ProjectDetails?.ProjectImages?.Link3 || "Default Link2",
                },
            },
        },
        {
            countPage: [1, 2, 3, 4, 5],
            id: "div2",
            SiteDefinition: {
                Title: translations?.SiteDefinition_2?.Title || "",
                Description: translations?.SiteDefinition_2?.Description || "Default Description",
            },
            ImportantPoints: {
                Title: translations?.ImportantPoints_2?.Title || "",
                ControlPanel: translations?.ImportantPoints_2?.AdminPage || "Default Control Panel",
                ProductManagement: translations?.ImportantPoints_2?.SupervisorPage || "Default Product Management",
                OrderManagement: translations?.ImportantPoints_2?.SearchFunctionality || "Default Order Management",
            },
            ProjectDetails: {
                Title: translations?.Project_2_Details?.Title || "Default Title",
                Description: translations?.Project_2_Details?.Description || "Default Description",
                Technologies: {
                    _1: translations?.Project_2_Details?.Technologies._1,
                    _2: translations?.Project_2_Details?.Technologies._2,
                    _3: translations?.Project_2_Details?.Technologies._3,
                    _4: translations?.Project_2_Details?.Technologies._4,
                    _5: translations?.Project_2_Details?.Technologies._5,
                },
                ProjectImages: {
                    Title1: translations?.Project_2_Details?.ProjectImages?.Title1 || "Default Title",
                    Link1: translations?.Project_2_Details?.ProjectImages?.Link1 || "Default Link1",
                    Link2: translations?.Project_2_Details?.ProjectImages?.Link2 || "Default Link2",
                    Link3: translations?.Project_2_Details?.ProjectImages?.Link3 || "Default Link2",
                },
            },
        },
        {
            countPage: [1, 2, 3, 4, 5, 6],
            id: "div3",
            SiteDefinition: {
                Title: translations?.Project_3_Attendance?.Title || "Default Title",
                Description: translations?.Project_3_Attendance?.Description || "Default Description",
            },
            ImportantPoints: {
                Title: translations?.Project_3_Attendance?.MainFeatures?.Title || "",
                AttendanceManagement: translations?.Project_3_Attendance?.MainFeatures?.AttendanceManagement || "Default Attendance Management",
                AttendanceReports: translations?.Project_3_Attendance?.MainFeatures?.AttendanceReports || "Default Attendance Reports",
                StudentPromotion: translations?.Project_3_Attendance?.MainFeatures?.StudentPromotion || "Default Student Promotion",
                AdminPanel: translations?.Project_3_Attendance?.MainFeatures?.AdminPanel || "Default Admin Panel",
                SecureAuthentication: translations?.Project_3_Attendance?.MainFeatures?.SecureAuthentication || "Default Secure Authentication",
                ResponsiveDesign: translations?.Project_3_Attendance?.MainFeatures?.ResponsiveDesign || "Default Responsive Design",
            },
            ProjectDetails: {
                Title: translations?.Project_3_Attendance?.TechnologiesUsed?.Title || "Default Title",
                Description: translations?.Project_3_Attendance?.ProjectGoal?.Description || "Default Description",
                Technologies: {
                    Frontend: {
                        _1: translations?.Project_3_Attendance?.TechnologiesUsed?.Frontend?._1 || "Default Frontend 1",
                        _2: translations?.Project_3_Attendance?.TechnologiesUsed?.Frontend?._2 || "Default Frontend 2",
                        _3: translations?.Project_3_Attendance?.TechnologiesUsed?.Frontend?._3 || "Default Frontend 3",
                    },
                    Backend: {
                        _1: translations?.Project_3_Attendance?.TechnologiesUsed?.Backend?._1 || "Default Backend 1",
                        _2: translations?.Project_3_Attendance?.TechnologiesUsed?.Backend?._2 || "Default Backend 2",
                        _3: translations?.Project_3_Attendance?.TechnologiesUsed?.Backend?._3 || "Default Backend 3",
                        _4: translations?.Project_3_Attendance?.TechnologiesUsed?.Backend?._4 || "Default Backend 4",
                        _5: translations?.Project_3_Attendance?.TechnologiesUsed?.Backend?._5 || "Default Backend 5",
                    },
                },
                ProjectGoal: {
                    Title: translations?.Project_3_Attendance?.ProjectGoal?.Title || "Default Title",
                    Description: translations?.Project_3_Attendance?.ProjectGoal?.Description || "Default Description",
                },
                Integration: {
                    Title: translations?.Project_3_Attendance?.Integration?.Title || "Default Title",
                    Description: translations?.Project_3_Attendance?.Integration?.Description || "Default Description",
                },
                PromotionFeatures: {
                    Title: translations?.Project_3_Attendance?.PromotionFeature?.Title || "Default Title",
                    Description: translations?.Project_3_Attendance?.PromotionFeature?.Description || "Default Description",
                },
                ProjectImages: {
                    Title1: translations?.Project_2_Details?.ProjectImages?.Title1 || "Default Title",
                    Link1: translations?.Project_2_Details?.ProjectImages?.Link1 || "Default Link1",
                    Link2: translations?.Project_2_Details?.ProjectImages?.Link2 || "Default Link2",
                    Link3: translations?.Project_2_Details?.ProjectImages?.Link3 || "Default Link3",
                },
            },
        },
        {
            countPage: [1, 2, 3, 4, 5, 6],
            id: "div4",
            SiteDefinition: {
                Title: translations?.Project_Olive_Oil_Store?.Title || "Default Title",
                Description: translations?.Project_Olive_Oil_Store?.Description || "Default Description",
            },
            ImportantPoints: {
                Title: translations?.Project_Olive_Oil_Store?.MainFeatures?.Title || "Default Title",
                DynamicProductManagement: translations?.Project_Olive_Oil_Store?.MainFeatures?.DynamicProductManagement || "Default DynamicProductManagement",
                OrderTracking: translations?.Project_Olive_Oil_Store?.MainFeatures?.OrderTracking || "Default OrderTracking",
                ReviewSystem: translations?.Project_Olive_Oil_Store?.MainFeatures?.ReviewSystem || "Default ReviewSystem",
                SecureAuthentication: translations?.Project_Olive_Oil_Store?.MainFeatures?.SecureAuthentication || "Default SecureAuthentication",
                CentralizedAPISettings: translations?.Project_Olive_Oil_Store?.MainFeatures?.CentralizedAPISettings || "Default CentralizedAPISettings",
                ResponsiveDesign: translations?.Project_Olive_Oil_Store?.MainFeatures?.ResponsiveDesign || "Default ResponsiveDesign",
                CodeSeparation: translations?.Project_Olive_Oil_Store?.MainFeatures?.CodeSeparation || "Default CodeSeparation",
            },
            ProjectDetails: {
                Title: translations?.Project_Olive_Oil_Store?.TechnologiesUsed?.Title || "Default Title",
                Technologies: {
                    Frontend: {
                        _1: translations?.Project_Olive_Oil_Store?.TechnologiesUsed?.Frontend?._1 || "Default Frontend 1",
                        _2: translations?.Project_Olive_Oil_Store?.TechnologiesUsed?.Frontend?._2 || "Default Frontend 2",
                        _3: translations?.Project_Olive_Oil_Store?.TechnologiesUsed?.Frontend?._3 || "Default Frontend 3",
                    },
                    Backend: {
                        _1: translations?.Project_Olive_Oil_Store?.TechnologiesUsed?.Backend?._1 || "Default Backend 1",
                        _2: translations?.Project_Olive_Oil_Store?.TechnologiesUsed?.Backend?._2 || "Default Backend 2",
                        _3: translations?.Project_Olive_Oil_Store?.TechnologiesUsed?.Backend?._3 || "Default Backend 3",
                        _4: translations?.Project_Olive_Oil_Store?.TechnologiesUsed?.Backend?._4 || "Default Backend 4",
                        _5: translations?.Project_Olive_Oil_Store?.TechnologiesUsed?.Backend?._5 || "Default Backend 5",
                    },
                },
                ProjectGoal: {
                    Title: translations?.Project_Olive_Oil_Store?.ProjectGoal?.Title || "Default Title",
                    Description: translations?.Project_Olive_Oil_Store?.ProjectGoal?.Description || "Default Description",
                },
                Integration: {
                    Title: translations?.Project_Olive_Oil_Store?.Integration?.Title || "Default Title",
                    Description: translations?.Project_Olive_Oil_Store?.Integration?.Description || "Default Description",
                },
                ReviewFeature: {
                    Title: translations?.Project_Olive_Oil_Store?.ReviewFeature?.Title || "Default Title",
                    Description: translations?.Project_Olive_Oil_Store?.ReviewFeature?.Description || "Default Description",
                },
                ProjectImages: {
                    Title1: translations?.Project_Olive_Oil_Store?.ProjectImages?.Title1 || "Default Title",
                    Link1: translations?.Project_Olive_Oil_Store?.ProjectImages?.Link1 || "Default Link1",
                    Link2: translations?.Project_Olive_Oil_Store?.ProjectImages?.Link2 || "Default Link2",
                    Link3: translations?.Project_Olive_Oil_Store?.ProjectImages?.Link3 || "Default Link3",
                },
            },
        },
        {
            countPage: [1, 2, 3, 4, 5],
            id: "div5", // Changed from div4 to div5 to be unique
            SiteDefinition: {
                Title: translations?.Project_Kharji_Cleaning_Services?.Title || "Default Title",
                Description: translations?.Project_Kharji_Cleaning_Services?.Description || "Default Description",
            },
            ImportantPoints: {
                Title: translations?.Project_Kharji_Cleaning_Services?.MainFeatures?.Title || "",

                ModernUI: translations?.Project_Kharji_Cleaning_Services?.MainFeatures?.ModernUI || "",

                GalleryCarousel: translations?.Project_Kharji_Cleaning_Services?.MainFeatures?.GalleryCarousel || "",

                ChatBot: translations?.Project_Kharji_Cleaning_Services?.MainFeatures?.ChatBot || "",
                Security: translations?.Project_Kharji_Cleaning_Services?.MainFeatures?.Security || "",

                SessionManagement: translations?.Project_Kharji_Cleaning_Services?.MainFeatures?.SessionManagement || "",

                Analytics: translations?.Project_Kharji_Cleaning_Services?.MainFeatures?.Analytics || "",

                ResponsiveDesign: translations?.Project_Kharji_Cleaning_Services?.MainFeatures?.ResponsiveDesign || "",
                ContentUs: translations?.Project_Kharji_Cleaning_Services?.MainFeatures?.Content || "",
            },

            ProjectDetails: {
                Title: translations?.Project_Kharji_Cleaning_Services?.TechnologiesUsed?.Title || "Default Title",
                Technologies: {
                    _1: translations?.Project_Kharji_Cleaning_Services?.TechnologiesUsed?.Frontend?._1,
                    _2: translations?.Project_Kharji_Cleaning_Services?.TechnologiesUsed?.Frontend?._2,
                    _3: translations?.Project_Kharji_Cleaning_Services?.TechnologiesUsed?.Frontend?._3,
                    _4: translations?.Project_Kharji_Cleaning_Services?.TechnologiesUsed?.Backend?._1,
                    _5: translations?.Project_Kharji_Cleaning_Services?.TechnologiesUsed?.Backend?._2,
                    _6: translations?.Project_Kharji_Cleaning_Services?.TechnologiesUsed?.Backend?._3,
                    _7: translations?.Project_Kharji_Cleaning_Services?.TechnologiesUsed?.AI?._1,
                },
                ProjectImages: {
                    Title1: translations?.Project_Kharji_Cleaning_Services?.ProjectImages?.Title1 || "Default Title",
                    Link1: translations?.Project_Kharji_Cleaning_Services?.ProjectImages?.Link1 || "Default Link1",
                    Link2: translations?.Project_Kharji_Cleaning_Services?.ProjectImages?.Link2 || "Default Link2",
                    Link3: translations?.Project_Kharji_Cleaning_Services?.ProjectImages?.Link3 || "Default Link2",
                },
            },
        },
        {
            countPage: [1, 2, 3, 4],
            id: "div6", // unique id for this project
            SiteDefinition: {
                Title: translations?.Down_Syndrome_Support_Platform?.Title || "Default Title",
                Description: translations?.Down_Syndrome_Support_Platform?.Description || "Default Description",
            },
            ImportantPoints: {
                Title: translations?.Down_Syndrome_Support_Platform?.MainFeatures?.Title || "",

                Dashboard: translations?.Down_Syndrome_Support_Platform?.MainFeatures?.Dashboard || "",
                AIChat: translations?.Down_Syndrome_Support_Platform?.MainFeatures?.AIChat || "",
                Authentication: translations?.Down_Syndrome_Support_Platform?.MainFeatures?.Authentication || "",
                FileUpload: translations?.Down_Syndrome_Support_Platform?.MainFeatures?.FileUpload || "",
                Security: translations?.Down_Syndrome_Support_Platform?.MainFeatures?.Security || "",
                TokenManagement: translations?.Down_Syndrome_Support_Platform?.MainFeatures?.TokenManagement || "",
            },

            ProjectDetails: {
                Title: translations?.Down_Syndrome_Support_Platform?.TechnologiesUsed?.Title || "Default Title",
                Technologies: {
                    _1: translations?.Down_Syndrome_Support_Platform?.TechnologiesUsed?.Backend?._1,
                    _2: translations?.Down_Syndrome_Support_Platform?.TechnologiesUsed?.Backend?._2,
                    _3: translations?.Down_Syndrome_Support_Platform?.TechnologiesUsed?.Backend?._3,
                    _4: translations?.Down_Syndrome_Support_Platform?.TechnologiesUsed?.Backend?._4,
                    _5: translations?.Down_Syndrome_Support_Platform?.TechnologiesUsed?.Backend?._5,
                    _6: translations?.Down_Syndrome_Support_Platform?.TechnologiesUsed?.Backend?._6,
                    _7: translations?.Down_Syndrome_Support_Platform?.TechnologiesUsed?.AI?._1,
                },
                ProjectImages: {
                    Title1: translations?.Down_Syndrome_Support_Platform?.ProjectLinks?.Title1 || "Default Title",
                    Link1: translations?.Down_Syndrome_Support_Platform?.ProjectLinks?.Link1 || "Default Link1",
                    Link2: translations?.Down_Syndrome_Support_Platform?.ProjectLinks?.Link2 || "Default Link2",
                    Link3: translations?.Down_Syndrome_Support_Platform?.ProjectLinks?.Link3 || "Default Link3",
                    Link4: translations?.Down_Syndrome_Support_Platform?.ProjectLinks?.Link4 || "Default Link4",
                },
            },
        },
        {
            countPage: [1, 2, 3, 4, 5],
            id: "div7",
            SiteDefinition: {
                Title: translations?.Project_7_Ecommerce?.Title || "Default Title",
                Description: translations?.Project_7_Ecommerce?.Description || "Default Description",
            },
            ImportantPoints: {
                Title: translations?.Project_7_Ecommerce?.MainFeatures?.Title || "",
                MultiChannelAuth: translations?.Project_7_Ecommerce?.MainFeatures?.MultiChannelAuth || "",
                CoreModules: translations?.Project_7_Ecommerce?.MainFeatures?.CoreModules || "",
                AdvancedReviews: translations?.Project_7_Ecommerce?.MainFeatures?.AdvancedReviews || "",
                Notifications: translations?.Project_7_Ecommerce?.MainFeatures?.Notifications || "",
                ImageUploads: translations?.Project_7_Ecommerce?.MainFeatures?.ImageUploads || "",
            },
            ProjectDetails: {
                Title: translations?.Project_7_Ecommerce?.TechnologiesUsed?.Title || "Default Title",
                Technologies: {
                    Backend: {
                        _1: translations?.Project_7_Ecommerce?.TechnologiesUsed?.Backend?._1 || "",
                        _2: translations?.Project_7_Ecommerce?.TechnologiesUsed?.Backend?._2 || "",
                        _3: translations?.Project_7_Ecommerce?.TechnologiesUsed?.Backend?._3 || "",
                        _4: translations?.Project_7_Ecommerce?.TechnologiesUsed?.Backend?._4 || "",
                        _5: translations?.Project_7_Ecommerce?.TechnologiesUsed?.Backend?._5 || "",
                    },
                    Services: {
                        _1: translations?.Project_7_Ecommerce?.TechnologiesUsed?.Services?._1 || "",
                        _2: translations?.Project_7_Ecommerce?.TechnologiesUsed?.Services?._2 || "",
                        _3: translations?.Project_7_Ecommerce?.TechnologiesUsed?.Services?._3 || "",
                    },
                },
                ProjectGoal: {
                    Title: translations?.Project_7_Ecommerce?.ProjectGoal?.Title || "Default Title",
                    Description: translations?.Project_7_Ecommerce?.ProjectGoal?.Description || "Default Description",
                },
                Integration: {
                    Title: translations?.Project_7_Ecommerce?.Integration?.Title || "Default Title",
                    Description: translations?.Project_7_Ecommerce?.Integration?.Description || "Default Description",
                },
                ProjectImages: {
                    Title1: translations?.Project_7_Ecommerce?.ProjectImages?.Title1 || "Default Title",
                    Link1: translations?.Project_7_Ecommerce?.ProjectImages?.Link1 || "Default Link1",
                    Link2: translations?.Project_7_Ecommerce?.ProjectImages?.Link2 || "Default Link2",
                    Link3: translations?.Project_7_Ecommerce?.ProjectImages?.Link3 || "Default Link3",
                    Link4: translations?.Project_7_Ecommerce?.ProjectImages?.Link4 || "Default Link3",
                },
            },
        },
        {
            countPage: [1, 2, 3, 4, 5],
            id: "div8",
            SiteDefinition: {
                Title: translations?.Project_8_ProStockManager?.Title || "Default Title",
                Description: translations?.Project_8_ProStockManager?.Description || "Default Description",
            },
            ImportantPoints: {
                Title: translations?.Project_8_ProStockManager?.MainFeatures?.Title || "",
                Dashboard: translations?.Project_8_ProStockManager?.MainFeatures?.Dashboard || "",
                SalesPurchases: translations?.Project_8_ProStockManager?.MainFeatures?.SalesPurchases || "",
                Subscriptions: translations?.Project_8_ProStockManager?.MainFeatures?.Subscriptions || "",
                Reports: translations?.Project_8_ProStockManager?.MainFeatures?.Reports || "",
                MultiTenancy: translations?.Project_8_ProStockManager?.MainFeatures?.MultiTenancy || "",
            },
            ProjectDetails: {
                Title: translations?.Project_8_ProStockManager?.TechnologiesUsed?.Title || "Default Title",
                Technologies: {
                    Frontend: {
                        _1: translations?.Project_8_ProStockManager?.TechnologiesUsed?.Frontend?._1 || "",
                        _2: translations?.Project_8_ProStockManager?.TechnologiesUsed?.Frontend?._2 || "",
                        _3: translations?.Project_8_ProStockManager?.TechnologiesUsed?.Frontend?._3 || "",
                    },
                    Backend: {
                        _1: translations?.Project_8_ProStockManager?.TechnologiesUsed?.Backend?._1 || "",
                        _2: translations?.Project_8_ProStockManager?.TechnologiesUsed?.Backend?._2 || "",
                        _3: translations?.Project_8_ProStockManager?.TechnologiesUsed?.Backend?._3 || "",
                    },
                    Tools: {
                        _1: translations?.Project_8_ProStockManager?.TechnologiesUsed?.Tools?._1 || "",
                        _2: translations?.Project_8_ProStockManager?.TechnologiesUsed?.Tools?._2 || "",
                        _3: translations?.Project_8_ProStockManager?.TechnologiesUsed?.Tools?._3 || "",
                        _4: translations?.Project_8_ProStockManager?.TechnologiesUsed?.Tools?._4 || "",
                    },
                },
                ProjectGoal: {
                    Title: translations?.Project_8_ProStockManager?.ProjectGoal?.Title || "Default Title",
                    Description: translations?.Project_8_ProStockManager?.ProjectGoal?.Description || "Default Description",
                },
                Integration: {
                    Title: translations?.Project_8_ProStockManager?.Integration?.Title || "Default Title",
                    Description: translations?.Project_8_ProStockManager?.Integration?.Description || "Default Description",
                },
                ProjectImages: {
                    Title1: translations?.Project_8_ProStockManager?.ProjectImages?.Title1 || "Default Title",
                    Link1: translations?.Project_8_ProStockManager?.ProjectImages?.Link1 || "Default Link1",
                    Link2: translations?.Project_8_ProStockManager?.ProjectImages?.Link2 || "Default Link2",
                    Link3: translations?.Project_8_ProStockManager?.ProjectImages?.Link3 || "Default Link3",
                },
            },
        },
        {
            countPage: [1, 2, 3, 4, 5],
            id: "div9",
            SiteDefinition: {
                Title: translations?.Project_9_EcommerceVitrineAPI?.Title || "Default Title",
                Description: translations?.Project_9_EcommerceVitrineAPI?.Description || "Default Description",
            },
            ImportantPoints: {
                Title: translations?.Project_9_EcommerceVitrineAPI?.MainFeatures?.Title || "",
                MultiChannelAuth: translations?.Project_9_EcommerceVitrineAPI?.MainFeatures?.AuthAndPermissions || "",
                CoreModules: translations?.Project_9_EcommerceVitrineAPI?.MainFeatures?.ProductManagement || "",
                AdvancedReviews: translations?.Project_9_EcommerceVitrineAPI?.MainFeatures?.MultiPayment || "",
                Notifications: translations?.Project_9_EcommerceVitrineAPI?.MainFeatures?.Security || "",
                ImageUploads: translations?.Project_9_EcommerceVitrineAPI?.MainFeatures?.Performance || "",
            },
            ProjectDetails: {
                Title: translations?.Project_9_EcommerceVitrineAPI?.TechnologiesUsed?.Title || "Default Title",
                Technologies: {
                    Backend: {
                        _1: translations?.Project_9_EcommerceVitrineAPI?.TechnologiesUsed?.Backend?._1 || "",
                        _2: translations?.Project_9_EcommerceVitrineAPI?.TechnologiesUsed?.Backend?._2 || "",
                        _3: translations?.Project_9_EcommerceVitrineAPI?.TechnologiesUsed?.Backend?._3 || "",
                        _4: translations?.Project_9_EcommerceVitrineAPI?.TechnologiesUsed?.Integrations?._1 || "",
                        _5: translations?.Project_9_EcommerceVitrineAPI?.TechnologiesUsed?.Integrations?._2 || "",
                    },
                    Services: {
                        _1: translations?.Project_9_EcommerceVitrineAPI?.TechnologiesUsed?.Integrations?._3 || "",
                        _2: translations?.Project_9_EcommerceVitrineAPI?.TechnologiesUsed?.Security?._1 || "",
                        _3: translations?.Project_9_EcommerceVitrineAPI?.TechnologiesUsed?.Security?._2 || "",
                    },
                },
                ProjectGoal: {
                    Title: translations?.Project_9_EcommerceVitrineAPI?.ProjectGoal?.Title || "Default Title",
                    Description: translations?.Project_9_EcommerceVitrineAPI?.ProjectGoal?.Description || "Default Description",
                },
                Integration: {
                    Title: translations?.Project_9_EcommerceVitrineAPI?.Integration?.Title || "Default Title",
                    Description: translations?.Project_9_EcommerceVitrineAPI?.Integration?.Description || "Default Description",
                },
                ProjectImages: {
                    Title1: translations?.Project_9_EcommerceVitrineAPI?.ProjectImages?.Title1 || "Default Title",
                    Link1: translations?.Project_9_EcommerceVitrineAPI?.ProjectImages?.Link1 || "Default Link1",
                    Link2: translations?.Project_9_EcommerceVitrineAPI?.ProjectImages?.Link2 || "Default Link2",
                    Link3: translations?.Project_9_EcommerceVitrineAPI?.ProjectImages?.Link3 || "Default Link3",
                },
            },
        },
        {
            countPage: [1, 2, 3, 4, 5],
            id: "div10",
            SiteDefinition: {
                Title: translations?.Project_10_ELipraryBackend?.Title || "Default Title",
                Description: translations?.Project_10_ELipraryBackend?.Description || "Default Description",
            },
            ImportantPoints: {
                Title: translations?.Project_10_ELipraryBackend?.MainFeatures?.Title || "",
                MultiChannelAuth: translations?.Project_10_ELipraryBackend?.MainFeatures?.AuthAndPermissions || "",
                CoreModules: translations?.Project_10_ELipraryBackend?.MainFeatures?.ProductManagement || "",
                AdvancedReviews: translations?.Project_10_ELipraryBackend?.MainFeatures?.MultiPayment || "",
                Notifications: translations?.Project_10_ELipraryBackend?.MainFeatures?.Security || "",
                ImageUploads: translations?.Project_10_ELipraryBackend?.MainFeatures?.FileUpload || "",
            },
            ProjectDetails: {
                Title: translations?.Project_10_ELipraryBackend?.TechnologiesUsed?.Title || "Default Title",
                Technologies: {
                    Backend: {
                        _1: translations?.Project_10_ELipraryBackend?.TechnologiesUsed?.Backend?._1 || "",
                        _2: translations?.Project_10_ELipraryBackend?.TechnologiesUsed?.Backend?._2 || "",
                        _3: translations?.Project_10_ELipraryBackend?.TechnologiesUsed?.Backend?._3 || "",
                        _4: translations?.Project_10_ELipraryBackend?.TechnologiesUsed?.Integrations?._1 || "",
                        _5: translations?.Project_10_ELipraryBackend?.TechnologiesUsed?.Integrations?._2 || "",
                    },
                    Services: {
                        _1: translations?.Project_10_ELipraryBackend?.TechnologiesUsed?.Integrations?._3 || "",
                        _2: translations?.Project_10_ELipraryBackend?.TechnologiesUsed?.SecurityAndTools?._1 || "",
                        _3: translations?.Project_10_ELipraryBackend?.TechnologiesUsed?.SecurityAndTools?._2 || "",
                    },
                },
                ProjectGoal: {
                    Title: translations?.Project_10_ELipraryBackend?.ProjectGoal?.Title || "Default Title",
                    Description: translations?.Project_10_ELipraryBackend?.ProjectGoal?.Description || "Default Description",
                },
                Integration: {
                    Title: translations?.Project_10_ELipraryBackend?.Integration?.Title || "Default Title",
                    Description: translations?.Project_10_ELipraryBackend?.Integration?.Description || "Default Description",
                },
                ProjectImages: {
                    Title1: translations?.Project_10_ELipraryBackend?.ProjectImages?.Title1 || "Default Title",
                    Link1: translations?.Project_10_ELipraryBackend?.ProjectImages?.Link1 || "Default Link1",
                    Link2: translations?.Project_10_ELipraryBackend?.ProjectImages?.Link2 || "Default Link2",
                    Link3: translations?.Project_10_ELipraryBackend?.ProjectImages?.Link3 || "Default Link3",
                },
            },
        },
        {
            countPage: [1, 2, 3, 4, 5],
            id: "div11",
            SiteDefinition: {
                Title: translations?.Project_11_BizReach?.Title || "Default Title",
                Description: translations?.Project_11_BizReach?.Description || "Default Description",
            },
            ImportantPoints: {
                Title: translations?.Project_11_BizReach?.MainFeatures?.Title || "",
                WhatsAppApi: translations?.Project_11_BizReach?.MainFeatures?.WhatsAppApi || "",
                CustomerSegmentation: translations?.Project_11_BizReach?.MainFeatures?.CustomerSegmentation || "",
                ScheduledCampaigns: translations?.Project_11_BizReach?.MainFeatures?.ScheduledCampaigns || "",
                Encryption: translations?.Project_11_BizReach?.MainFeatures?.Encryption || "",
                TwoWayChat: translations?.Project_11_BizReach?.MainFeatures?.TwoWayChat || "",
                Reports: translations?.Project_11_BizReach?.MainFeatures?.Reports || "",
            },
            ProjectDetails: {
                Title: translations?.Project_11_BizReach?.TechnologiesUsed?.Title || "Default Title",
                Technologies: {
                    Backend: {
                        _1: translations?.Project_11_BizReach?.TechnologiesUsed?.Backend?._1 || "",
                        _2: translations?.Project_11_BizReach?.TechnologiesUsed?.Backend?._2 || "",
                        _3: translations?.Project_11_BizReach?.TechnologiesUsed?.Backend?._3 || "",
                        _4: translations?.Project_11_BizReach?.TechnologiesUsed?.Backend?._4 || "",
                        _5: translations?.Project_11_BizReach?.TechnologiesUsed?.Backend?._5 || "",
                    },
                    Services: {
                        _1: translations?.Project_11_BizReach?.TechnologiesUsed?.Services?._1 || "",
                        _2: translations?.Project_11_BizReach?.TechnologiesUsed?.Services?._2 || "",
                        _3: translations?.Project_11_BizReach?.TechnologiesUsed?.Services?._3 || "",
                    },
                },
                ProjectGoal: {
                    Title: translations?.Project_11_BizReach?.ProjectGoal?.Title || "Default Title",
                    Description: translations?.Project_11_BizReach?.ProjectGoal?.Description || "Default Description",
                },
                Integration: {
                    Title: translations?.Project_11_BizReach?.Integration?.Title || "Default Title",
                    Description: translations?.Project_11_BizReach?.Integration?.Description || "Default Description",
                },
                ProjectImages: {
                    Title1: translations?.Project_11_BizReach?.ProjectImages?.Title1 || "Default Title",
                    Link1: translations?.Project_11_BizReach?.ProjectImages?.Link1 || "Default Link1",
                    Link2: translations?.Project_11_BizReach?.ProjectImages?.Link2 || "Default Link2",
                    Link3: translations?.Project_11_BizReach?.ProjectImages?.Link3 || "Default Link3",
                },
            },
        },
        {
            countPage: [1, 2, 3, 4, 5, 6],
            id: "div12",
            Platform: translations?.Project_12_Clinixa?.Platform || "",
            SiteDefinition: {
                Title: translations?.Project_12_Clinixa?.Title || "Default Title",
                Description: translations?.Project_12_Clinixa?.Description || "Default Description",
            },
            ImportantPoints: {
                Title: translations?.Project_12_Clinixa?.MainFeatures?.Title || "",
                Patients: translations?.Project_12_Clinixa?.MainFeatures?.Patients || "",
                Queue: translations?.Project_12_Clinixa?.MainFeatures?.Queue || "",
                Billing: translations?.Project_12_Clinixa?.MainFeatures?.Billing || "",
                Inventory: translations?.Project_12_Clinixa?.MainFeatures?.Inventory || "",
                Backup: translations?.Project_12_Clinixa?.MainFeatures?.Backup || "",
                License: translations?.Project_12_Clinixa?.MainFeatures?.License || "",
            },
            ProjectDetails: {
                Title: translations?.Project_12_Clinixa?.TechnologiesUsed?.Title || "Default Title",
                Technologies: {
                    Backend: {
                        _1: translations?.Project_12_Clinixa?.TechnologiesUsed?.Backend?._1 || "",
                        _2: translations?.Project_12_Clinixa?.TechnologiesUsed?.Backend?._2 || "",
                        _3: translations?.Project_12_Clinixa?.TechnologiesUsed?.Backend?._3 || "",
                        _4: translations?.Project_12_Clinixa?.TechnologiesUsed?.Backend?._4 || "",
                        _5: translations?.Project_12_Clinixa?.TechnologiesUsed?.Backend?._5 || "",
                    },
                    Services: {
                        _1: translations?.Project_12_Clinixa?.TechnologiesUsed?.Services?._1 || "",
                        _2: translations?.Project_12_Clinixa?.TechnologiesUsed?.Services?._2 || "",
                        _3: translations?.Project_12_Clinixa?.TechnologiesUsed?.Services?._3 || "",
                    },
                },
                ProjectGoal: {
                    Title: translations?.Project_12_Clinixa?.ProjectGoal?.Title || "Default Title",
                    Description: translations?.Project_12_Clinixa?.ProjectGoal?.Description || "Default Description",
                },
                Integration: {
                    Title: translations?.Project_12_Clinixa?.Integration?.Title || "Default Title",
                    Description: translations?.Project_12_Clinixa?.Integration?.Description || "Default Description",
                },
                ProjectImages: {
                    Title1: translations?.Project_12_Clinixa?.ProjectImages?.Title1 || "Default Title",
                    Link1: translations?.Project_12_Clinixa?.ProjectImages?.Link1 || "",
                    Link2: translations?.Project_12_Clinixa?.ProjectImages?.Link2 || "",
                    Link3: translations?.Project_12_Clinixa?.ProjectImages?.Link3 || "",
                },
            },
        },
    ];

    return (
        isClient && (
            <>
                <style>
                    {
                        `
                        .perspective {
                            perspective: 2000px;
                        }
                        .page {
                            position: absolute;
                            width: 100%;
                            height: 100%;
                            transition: transform 1s ease;
                            transform-origin: left;
                        }
                        .hidden-text {
                            opacity: 0;
                            transition: opacity 0.5s ease;
                        }
                        .visible-text {
                            opacity: 1;
                        }
                        `
                    }
                </style>
                <section
                    className="w-full min-h-screen bg-slate-50 relative overflow-hidden pt-32 pb-20 dark:bg-[#0d1416]"
                >
                    {/* Background Decorative Elements */}
                    <div className="fixed inset-0 -z-10 pointer-events-none">
                        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-400/5 dark:bg-blue-900/20 blur-[120px] rounded-full" />
                        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-cyan-400/5 dark:bg-cyan-900/20 blur-[120px] rounded-full" />
                    </div>

                    <div className="container mx-auto px-6 relative z-10">
                        <motion.div 
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="text-center mb-20"
                        >
                            <h2 className="text-5xl md:text-7xl font-black text-slate-900 dark:text-white tracking-tighter mb-6 [text-shadow:_0_2px_4px_rgba(255,255,255,0.8)] dark:[text-shadow:none]">
                                {translations?.Projects?.Projects}
                            </h2>
                            <div className="w-32 h-2 bg-gradient-to-r from-blue-700 to-indigo-900 mx-auto rounded-full shadow-sm" />
                            <p className="mt-6 text-slate-600 dark:text-slate-400 font-bold max-w-2xl mx-auto text-lg uppercase tracking-[0.2em]">
                                {isRTL ? "معرض المشاريع التفاعلي" : "Interactive Projects Showcase"}
                            </p>
                        </motion.div>

                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-24 justify-items-center">
                            {projectContent?.map((content, index) => (
                                <motion.div
                                    key={content.id}
                                    initial={{ opacity: 0, scale: 0.9 }}
                                    whileInView={{ opacity: 1, scale: 1 }}
                                    viewport={{ once: true }}
                                    transition={{ duration: 0.5, delay: index * 0.1 }}
                                    className="relative group"
                                >
                                    <FlipBookItem
                                        content={content}
                                        index={index}
                                        isRTL={isRTL}
                                        pages={pages}
                                        totalPages={totalPages}
                                        flipNext={flipNext}
                                        flipPrev={flipPrev}
                                        translations={translations}
                                        getPageBackground={getPageBackground}
                                        getProjectsImage={getProjectsImage}
                                        getProjectsLinkes={getProjectsLinkes}
                                    />
                                </motion.div>
                            ))}
                        </div>
                    </div>
                </section>
            </>
        )
    );
};

export default BookFlip;
