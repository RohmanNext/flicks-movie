"use client";

import React from "react";
import Sidebar from "@/components/Sidebar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen text-white flex relative">
      <div className="fixed left-0 top-0 z-50">
        <Sidebar />
      </div>

      <div className="flex-1 lg:pl-72 min-h-screen flex flex-col">
        {children}
      </div>
    </div>
  );
}
