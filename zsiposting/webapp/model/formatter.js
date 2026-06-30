sap.ui.define([], function () {
    "use strict";

    return {

        formatAmount: function (vAmount, sCurrency) {

            if (
                vAmount === null ||
                vAmount === undefined ||
                vAmount === ""
            ) {
                return "";
            }

            return Number(vAmount)
                .toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                }) +
                " " +
                (sCurrency || "");
        }
    };
});