<script setup lang="ts">
import { Search, Home, FolderOpen, PieChart, Users, MessageSquare, Settings } from 'lucide-vue-next'
</script>

<template>
  <!-- Navbar -->
  <nav id="navbar" class="top-0 left-0 p-0 w-20 hover:w-64 h-screen fixed bg-[#1a1b21] transition-all duration-300 ease-[cubic-bezier(0.175,0.685,0.32,1)] overflow-y-auto overflow-x-hidden z-[100] font-['Poppins',sans-serif] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-[#1a1b21] [&::-webkit-scrollbar-thumb]:bg-[#a892ff]">
    <ul class="m-0 p-0 list-none flex flex-col justify-center items-center">
      
      <!-- Navbar Logo -->
      <li class="m-0 mb-8 w-full h-20 bg-[#17171c] flex items-center">
        <a class="w-[calc(5rem-8px)] py-4 flex justify-center items-center hover:bg-transparent">
          <svg xmlns="http://www.w3.org/2000/svg" id="Layer_1" data-name="Layer 1" viewBox="0 0 1438.88 1819.54" class="h-8 fill-white">
            <polygon points="925.79 318.48 830.56 0 183.51 1384.12 510.41 1178.46 925.79 318.48"/>
            <polygon points="1438.88 1663.28 1126.35 948.08 111.98 1586.26 0 1819.54 1020.91 1250.57 1123.78 1471.02 783.64 1663.28 1438.88 1663.28"/>
          </svg>
        </a>
      </li>

      <!-- Search -->
      <li class="px-2 w-full cursor-pointer">
        <router-link to="/buscar" class="py-4 w-full relative text-[#808080] rounded hover:text-white hover:bg-[#22232a] hover:shadow-[0_17px_30px_-10px_rgba(0,0,0,0.25)] flex items-center transition-all duration-200 ease-[cubic-bezier(0.175,0.685,0.32,1)] [&.router-link-active]:text-white [&.router-link-active]:bg-[#22232a] [&.router-link-active]:shadow-[0_17px_30px_-10px_rgba(0,0,0,0.25)]">
          <div class="w-[calc(5rem-1rem-8px)] relative flex justify-center items-center">
            <Search class="w-[1.4rem] h-[1.4rem]" />
          </div>
          <span class="m-0 w-0 text-ellipsis whitespace-nowrap overflow-hidden opacity-0 transition-all duration-300 ease-[cubic-bezier(0.175,0.685,0.32,1)] group-hover:w-[calc(100%-5rem+8px)] group-hover:opacity-100">Search</span>
        </router-link>
      </li>

      <!-- Home -->
      <li class="px-2 w-full cursor-pointer">
        <router-link to="/" class="py-4 w-full relative text-[#808080] rounded hover:text-white hover:bg-[#22232a] hover:shadow-[0_17px_30px_-10px_rgba(0,0,0,0.25)] flex items-center transition-all duration-200 ease-[cubic-bezier(0.175,0.685,0.32,1)] [&.router-link-active]:text-white [&.router-link-active]:bg-[#22232a] [&.router-link-active]:shadow-[0_17px_30px_-10px_rgba(0,0,0,0.25)]">
          <div class="w-[calc(5rem-1rem-8px)] relative flex justify-center items-center">
            <Home class="w-[1.4rem] h-[1.4rem]" />
          </div>
          <span class="m-0 w-0 text-ellipsis whitespace-nowrap overflow-hidden opacity-0 transition-all duration-300 ease-[cubic-bezier(0.175,0.685,0.32,1)]">Home</span>
        </router-link>
      </li>

      <!-- Projects -->
      <li class="px-2 w-full cursor-pointer">
        <router-link to="/proyectos" class="py-4 w-full relative text-[#808080] rounded hover:text-white hover:bg-[#22232a] hover:shadow-[0_17px_30px_-10px_rgba(0,0,0,0.25)] flex items-center transition-all duration-200 ease-[cubic-bezier(0.175,0.685,0.32,1)] [&.router-link-active]:text-white [&.router-link-active]:bg-[#22232a] [&.router-link-active]:shadow-[0_17px_30px_-10px_rgba(0,0,0,0.25)]">
          <div class="w-[calc(5rem-1rem-8px)] relative flex justify-center items-center">
            <FolderOpen class="w-[1.4rem] h-[1.4rem]" />
          </div>
          <span class="m-0 w-0 text-ellipsis whitespace-nowrap overflow-hidden opacity-0 transition-all duration-300 ease-[cubic-bezier(0.175,0.685,0.32,1)]">Projects</span>
        </router-link>
      </li>

      <!-- Dashboard -->
      <li class="px-2 w-full cursor-pointer">
        <router-link to="/dashboard" class="py-4 w-full relative text-[#808080] rounded hover:text-white hover:bg-[#22232a] hover:shadow-[0_17px_30px_-10px_rgba(0,0,0,0.25)] flex items-center transition-all duration-200 ease-[cubic-bezier(0.175,0.685,0.32,1)] [&.router-link-active]:text-white [&.router-link-active]:bg-[#22232a] [&.router-link-active]:shadow-[0_17px_30px_-10px_rgba(0,0,0,0.25)]">
          <div class="w-[calc(5rem-1rem-8px)] relative flex justify-center items-center">
            <PieChart class="w-[1.4rem] h-[1.4rem]" />
          </div>
          <span class="m-0 w-0 text-ellipsis whitespace-nowrap overflow-hidden opacity-0 transition-all duration-300 ease-[cubic-bezier(0.175,0.685,0.32,1)]">Dashboard</span>
        </router-link>
      </li>

      <!-- Team -->
      <li class="px-2 w-full cursor-pointer">
        <router-link to="/team" class="py-4 w-full relative text-[#808080] rounded hover:text-white hover:bg-[#22232a] hover:shadow-[0_17px_30px_-10px_rgba(0,0,0,0.25)] flex items-center transition-all duration-200 ease-[cubic-bezier(0.175,0.685,0.32,1)] [&.router-link-active]:text-white [&.router-link-active]:bg-[#22232a] [&.router-link-active]:shadow-[0_17px_30px_-10px_rgba(0,0,0,0.25)]">
          <div class="w-[calc(5rem-1rem-8px)] relative flex justify-center items-center">
            <Users class="w-[1.4rem] h-[1.4rem]" />
          </div>
          <span class="m-0 w-0 text-ellipsis whitespace-nowrap overflow-hidden opacity-0 transition-all duration-300 ease-[cubic-bezier(0.175,0.685,0.32,1)]">Team</span>
        </router-link>
      </li>

      <!-- Support -->
      <li class="px-2 w-full cursor-pointer">
        <router-link to="/support" class="py-4 w-full relative text-[#808080] rounded hover:text-white hover:bg-[#22232a] hover:shadow-[0_17px_30px_-10px_rgba(0,0,0,0.25)] flex items-center transition-all duration-200 ease-[cubic-bezier(0.175,0.685,0.32,1)] [&.router-link-active]:text-white [&.router-link-active]:bg-[#22232a] [&.router-link-active]:shadow-[0_17px_30px_-10px_rgba(0,0,0,0.25)]">
          <div class="w-[calc(5rem-1rem-8px)] relative flex justify-center items-center">
            <MessageSquare class="w-[1.4rem] h-[1.4rem]" />
          </div>
          <span class="m-0 w-0 text-ellipsis whitespace-nowrap overflow-hidden opacity-0 transition-all duration-300 ease-[cubic-bezier(0.175,0.685,0.32,1)]">Support</span>
        </router-link>
      </li>

      <!-- Settings -->
      <li class="px-2 w-full cursor-pointer">
        <router-link to="/configuracion" class="py-4 w-full relative text-[#808080] rounded hover:text-white hover:bg-[#22232a] hover:shadow-[0_17px_30px_-10px_rgba(0,0,0,0.25)] flex items-center transition-all duration-200 ease-[cubic-bezier(0.175,0.685,0.32,1)] [&.router-link-active]:text-white [&.router-link-active]:bg-[#22232a] [&.router-link-active]:shadow-[0_17px_30px_-10px_rgba(0,0,0,0.25)]">
          <div class="w-[calc(5rem-1rem-8px)] relative flex justify-center items-center">
            <Settings class="w-[1.4rem] h-[1.4rem]" />
          </div>
          <span class="m-0 w-0 text-ellipsis whitespace-nowrap overflow-hidden opacity-0 transition-all duration-300 ease-[cubic-bezier(0.175,0.685,0.32,1)]">Settings</span>
        </router-link>
      </li>

    </ul>
  </nav>
</template>

<!-- Ya no necesitamos escribir bloques largos de CSS tradicional, Tailwind maneja todo directamente en el template -->
<style scoped>
#navbar:hover span {
  width: calc(100% - 4rem + 8px);
  opacity: 1;
}
</style>