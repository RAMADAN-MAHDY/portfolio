'use client'

import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import Image from 'next/image';

const Vismeforms = () => {
  return (
    <div className='w-full rounded-l-[100px] rounded-r-[100px] h-[340px] sm:h-[540px] relative flex items-center justify-center'>
            {/* <SpiderWeb /> */}
        <div className='absolute flex items-center justify-center mr-[-66px] sm:mr-[-105px]'>
            <Image 
              src='/ramadan-mahdy-hero-profile.jpg' 
              className='w-[187px] mt-[-82px] h-[221px] sm:w-[297px] sm:mt-[-130px] sm:h-[351px] z-20 ' 
              style={{clipPath: 'polygon(34% 0, 100% 31%, 100% 100%, 34% 66%)'}} 
              alt='Ramadan Mahdy Full-Stack Web Developer Profile Picture'
              width={297}
              height={351}
            />
        </div>
        <DotLottieReact
            className='absolute w-full h-[340px] sm:h-[540px]'
            src="https://lottie.host/66cb797a-5652-4998-8b9b-42542b1d8b17/z49M1iCPo5.lottie"
            autoplay
        />
    </div>
  );
};

export default Vismeforms;
 
















// import SpiderWeb from '@/app/componant/SpiderWeb';



// const Vismeforms =() =>{

// return(
//     <>
//    <div className="relative mt-[0px] h-[10%] sm:h-[30%]  w-[100%] sm:w-[100%] sm-mt-3 bg-[#121431] z-10">
// {/* SpiderWeb as background */}
//  <div className="absolute top-0 left-0 w-full h-full -z-10">
//     <SpiderWeb height="100%" />
// </div>
// <div className="visme_d" data-title="Untitled Project" data-url="y4v7xmqg-untitled-project" data-domain="forms" data-full-page="false" data-min-height="500px" data-form-id="87718"></div>
// <script src="https://static-bundles.visme.co/forms/vismeforms-embed.js" async></script>
// <div className="bg-[#0c0c0c93] w-full h-6 sm:mt-[-90px] mt-[-120px]"></div>
// <div className="bg-[#fa070700] w-full h-full top-0 left-0 z-50 absolute"></div>
// </div>
    
//  </>
// )

// }
// export default Vismeforms ;
