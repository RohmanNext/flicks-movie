"use client";

import React from "react";
import withAdmin from "@/hoc/withAdmin";

const DashboardPage: React.FC = () => {
  return (
    <div className="min-h-screen px-6 md:px-16 lg:px-20 pt-24 md:pt-28 lg:pt-24 text-gray-500 text-center">
      Select an option from the left menu
    </div>
  );
};

export default withAdmin(DashboardPage);