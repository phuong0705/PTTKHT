document.addEventListener('DOMContentLoaded', () => {
  const slider = document.querySelector('.home-hero-swiper');

  if (!slider || typeof Swiper === 'undefined') {
    return;
  }

  const slideCount = slider.querySelectorAll('.swiper-slide').length;

  new Swiper('.home-hero-swiper', {
    slidesPerView: 1,
    effect: 'slide',
    speed: 800,
    loop: slideCount > 1,
    autoplay: slideCount > 1
      ? {
          delay: 4000,
          disableOnInteraction: false
        }
      : false,
    pagination: {
      el: '.home-hero-swiper .swiper-pagination',
      clickable: true
    }
  });
});
