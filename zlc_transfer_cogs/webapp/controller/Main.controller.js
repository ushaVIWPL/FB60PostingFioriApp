sap.ui.define([
    "sap/ui/core/mvc/Controller",
        "sap/ui/model/json/JSONModel",
   "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
        "sap/m/MessageBox"

], function (Controller, JSONModel,Filter, FilterOperator, MessageBox) {
    "use strict";

    return Controller.extend("com.lc.transfer.ocpna.zlctransfercogs.controller.Main", {
        onInit() {

             var oDateModel = new JSONModel({
                valueDP10: new Date() // current date
            });

            this.getView().setModel(oDateModel);
        },


        onGo: function () {

            var oDate = this.byId("DP10").getDateValue();

            if (!oDate) {
                sap.m.MessageToast.show("Select Month");
                return;
            }

            // First day of selected month
            var dFrom = new Date(
                oDate.getFullYear(),
                oDate.getMonth(),
                1
            );

            // Last day of selected month
            var dTo = new Date(
                oDate.getFullYear(),
                oDate.getMonth() + 1,
                0
            );

            dTo.setHours(23, 59, 59, 999);

            var oTable = this.byId("idLandingCostTable");
            var oBinding = oTable.getBinding("items");

            var oFilter = new Filter({
                filters: [
                    new Filter(
                        "CreationDate",
                        FilterOperator.GE,
                        dFrom
                    ),
                    new Filter(
                        "CreationDate",
                        FilterOperator.LE,
                        dTo
                    )
                ],
                and: true
            });

            oBinding.filter([oFilter]);
        },
       deleteSelectedRecords: function (aSelectedItems) {

    var oModel =
        this.getOwnerComponent().getModel("LandingCost");
          var oTable = this.byId("idLandingCostTable");
    var aSelectedItems = oTable.getSelectedItems();

    var aPromises = [];

     aSelectedItems.forEach(function (oItem) {

        var oRow =
            oItem.getBindingContext("LandingCost").getObject();

        console.log("Deleting:", oRow);

        var sPath = oModel.createKey(
            "/ZI_LANDING_COST",
            {
                Uuid: oRow.Uuid
            }
        );

        aPromises.push(
            new Promise(function (resolve, reject) {

                oModel.remove(sPath, {
                    success: resolve,
                    error: reject
                });

            })
        );

    });

    return Promise.all(aPromises);
},
      onPostCogs: function () {

        var oView=this.getView();
        
       


    var oTable = this.byId("idLandingCostTable");
    var aSelectedItems = oTable.getSelectedItems();

    if (aSelectedItems.length === 0) {
        sap.m.MessageToast.show("No rows selected");
        return;
    }

    // Get selected month from DatePicker
    var oSelectedDate =
        this.byId("DP10").getDateValue();

    if (!oSelectedDate) {
        sap.m.MessageToast.show(
            "Please select a month"
        );
        return;
    }

    // Last day of selected month
  var oMonthEndDate = new Date(
    oSelectedDate.getFullYear(),
    oSelectedDate.getMonth() + 1,
    0,
    12,
    0,
    0
);
    var aItems = [];
    var fTotalCredit = 0;
    var sCurrency = "";
var sWBSElement ="";

var sCreditGlAccount ="";
    aSelectedItems.forEach(function (oItem) {

        var oRow =
            oItem
                .getBindingContext("LandingCost")
                .getObject();

        var fAmount =
            Number(
                oRow.DeliveryLandingCost || 0
            );

        if (fAmount <= 0) {
            return;
        }

        fTotalCredit += fAmount;

        sCurrency =
            oRow.Currency;
            sWBSElement=oRow.WBSElement;
            sCreditGlAccount=oRow.CreditGlAccount;

     aItems.push({
            CompanyCode:"1000",
WBSElement: oRow.WBSElement,
TaxCode:"I0",
TaxJurisdiction:"7700000000",
    GLAccount: oRow.CogsGl,
    DebitAmountInTransCrcy: fAmount.toFixed(2),
    TransactionCurrency: sCurrency,
    DocumentItemText: oRow.Material
});

    });

   // Credit line
aItems.push({
    CompanyCode:"1000",
    GLAccount: sCreditGlAccount,
    TaxCode:"I0",
    TaxJurisdiction:"7700000000",
    WBSElement: sWBSElement,
    CreditAmountInTransCrcy: fTotalCredit.toFixed(2),
    TransactionCurrency: sCurrency,
    DocumentItemText: "VESSEL"
});

    var oPayload = {

        CompanyCode: "1000",

        LedgerGroup: "0L",

        AccountingDocumentType: "SA",

        AccountingDocumentHeaderText:
            "VESSEL",

        DocumentDate:
            oMonthEndDate,

        PostingDate:
            oMonthEndDate,

        Items:
            aItems

    };

    console.log(
        "Journal Entry Payload",
        oPayload
    );

    var oPostingModel =
        this.getOwnerComponent()
            .getModel("PostJournal");
oView.setBusy(true);
   oPostingModel.create(
    "/FinsPostingGLHeaders",
    oPayload,
    {
        success: function (oData) {

            console.log("Temp Document Created", oData);

            oPostingModel.callFunction("/Post", {
                method: "POST",
                urlParameters: {
                    TmpId: oData.TmpId,
                    TmpIdType: oData.TmpIdType
                },

                success: function (oPostData) {

                     
 oTable.removeSelections(true);
                    console.log("Posted", oPostData);
oView.setBusy(false);
                    // Accounting document number
                    if (oPostData.Post.AccountingDocument
) {
                       MessageBox.success(
                            "Accounting Document: " +
                            oPostData.Post.AccountingDocument

                        );
                    }
                },

                error: function (oError) {
                    oView.setBusy(false);


                    MessageBox.error(
                        "Document created but posting failed"
                    );

                    console.error(oError);
                }
            });
        },

        error: function (oError) {
oView.setBusy(false);

            MessageBox.error(
                "Temporary document creation failed"
            );

            console.error(oError);
        }
    }
);

},
onSelectionChange: function (oEvent) {

    var oTable = this.byId("idLandingCostTable");

    var oSelectedItem = oEvent.getParameter("listItem");

    if (!oSelectedItem) {
        return;
    }

    var oSelectedData =
        oSelectedItem.getBindingContext("LandingCost").getObject();

    var sMaterial =
        oSelectedData.Material;

    var sValuationType =
        oSelectedData.ValuationType;

    oTable.removeSelections(true);

    oTable.getItems().forEach(function (oItem) {

        var oData =
            oItem.getBindingContext("LandingCost").getObject();

        if (
            oData.Material === sMaterial &&
            oData.ValuationType === sValuationType
        ) {
            oTable.setSelectedItem(oItem, true);
        }
    });
},
 
onRefresh: function () {

    var oTable =
        this.byId("idLandingCostTable");

    var oModel =
        this.getView().getModel("LandingCost");

    oTable.removeSelections(true);

    oModel.refresh(true);

    sap.m.MessageToast.show(
        "Data Refreshed"
    );
}
 

 
        
    });
});