
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/ui/core/BusyIndicator",
    "com/ocpna/zsiposting/model/formatter"


], (Controller, JSONModel, MessageBox, MessageToast, BusyIndicator, formatter) => {
    "use strict";

    return Controller.extend("com.ocpna.zsiposting.controller.Main", {
          formatter: formatter,
        onInit() {
this.getOwnerComponent()
    .getModel("Supplier")
    .setSizeLimit(100000);
            this.handleMetadataLoading();

            var oData = {

                header: {
                    supplier: "",
                    supplierName: "",
                    amount: "",
                    postingDate: "",
                    reference: ""
                },

                items: []

            };

            var oModel = new JSONModel(oData);

            this.getView().setModel(oModel);

        },

        onReferenceChange: function (oEvent) {

               var oInput = oEvent.getSource();

    // Remove error state
    oInput.setValueState("None");
    oInput.setValueStateText("");

    var sReference = oInput.getValue();

    var oModel = this.getView().getModel();

    var aItems = oModel.getProperty("/items") || [];

    aItems.forEach(function (item, index) {

        item.reference =
            sReference + "-" + (index + 1);

    });

    oModel.setProperty("/items", aItems);
},

        handleMetadataLoading: function () {
            // 1. Start global busy indicator
            BusyIndicator.show(0);

            // 2. Get the owner component to access models
            var oComponent = this.getOwnerComponent();

            // 3. Define V2 metadata promises
            var oV2Model1 = oComponent.getModel("SUPPLIERINVOICE");
            var oV2Model2 = oComponent.getModel("MaterialValuation");
            var oV2Model3 = oComponent.getModel("MaterialDocument");
            var oV2Model4 = oComponent.getModel("MaterialStock");
            var oV2Model5 = oComponent.getModel("ProductValuation");

            var pV2_1 = oV2Model1.metadataLoaded();
            var pV2_2 = oV2Model2.metadataLoaded();
            var pV2_3 = oV2Model3.metadataLoaded();
            var pV2_4 = oV2Model4.metadataLoaded();
            var pV2_5 = oV2Model5.metadataLoaded();

            // 4. Define V4 metadata promise
            var oV4Model = oComponent.getModel("Supplier");
            var pV4 = oV4Model.getMetaModel().requestObject("/");

            // 5. Combine all promises
            Promise.all([pV2_1, pV2_2, pV2_3, pV2_4, pV2_5, pV4])
                .then(function () {
                    // Success logic
                    // console.log("All metadata loaded successfully.");
                })
                .catch(function (oError) {
                    // Error handling logic
                    //console.error("Error loading metadata", oError);
                })
                .finally(function () {

                    // 6. Always hide indicator
                    BusyIndicator.hide();
                });
        },

        // ==========================================
        // SUPPLIER
        // ==========================================

        onSupplierChange: function (oEvent) {

            var oSelectedItem = oEvent.getParameter("selectedItem");

            if (!oSelectedItem) {
                return;
            }

            var oSupplier = oSelectedItem
                .getBindingContext("Supplier")
                .getObject();

            var oModel = this.getView().getModel();

            oModel.setProperty("/header/supplier", oSupplier.Supplier);

            oModel.setProperty(
                "/header/supplierName",
                oSupplier.SupplierName
            );

            console.log(oModel.getProperty("/header"));
        },

        // ==========================================
        // MATERIAL
        // ==========================================
        onMaterialChange: function (oEvent) {

            var oSelectedItem = oEvent.getParameter("selectedItem");

            if (!oSelectedItem) {
                return;
            }

            var oMaterial = oSelectedItem
                .getBindingContext("Supplier")
                .getObject();

            var oRowContext = oEvent
                .getSource()
                .getBindingContext();

            var sPath = oRowContext.getPath();

            var oModel = oRowContext.getModel();

            oModel.setProperty(
                sPath + "/material",
                oMaterial.Product
            );

            var sMaterial = oModel.getProperty(sPath + "/material");
            var sBatch = oModel.getProperty(sPath + "/valuationType");

            // Silent exit (no error, no popup)
            if (!sMaterial || !sBatch) {
                return;
            }
            console.log(oModel.getProperty(sPath));
            this._fetchAllCostInputs(oModel, sPath)
                .then((aResults) => {

                    this._calculateAllValues(oModel, sPath, aResults);
                    this._calculateAllItems(oModel);

                })
                .catch((err) => {
                    let sErrorMessage = "Cost calculation failed";

                    try {

                        // OData V2 error response
                        const oErrorResponse = JSON.parse(err.responseText);

                        sErrorMessage =
                            oErrorResponse?.error?.message?.value ||
                            sErrorMessage;

                    } catch (e) {

                        console.error("Error parsing backend message", e);

                    }

                    sap.m.MessageBox.error(sErrorMessage);

                });

        },
onTypeChange: function (oEvent) {
     // Main JSON model
    var oModel = this.getView().getModel();

    var oCombo = oEvent.getSource();

    var sNewType = oCombo.getSelectedKey();

    var oConfigModel = this.getView().getModel("Config");

    var sOldType = oConfigModel.getProperty("/type");

      var aItems = oModel.getProperty("/items") || [];

    // No items -> change directly
    if (aItems.length === 0) {
        oConfigModel.setProperty("/type", sNewType);
        return;
    }


    sap.m.MessageBox.confirm(
        "Are you sure you want to change the Item Entry Type?\n\nAll unsaved data will be cleared.",
        {
            title: "Confirm",
            actions: [
                sap.m.MessageBox.Action.OK,
                sap.m.MessageBox.Action.CANCEL
            ],

            onClose: function (sAction) {

                if (sAction === sap.m.MessageBox.Action.OK) {
 
      // Clear only table items
                    oModel.setProperty("/items", []);

                    // Clear table selection
                    this.byId("dialogTable")
                        .removeSelections(true);

                    // Update selected type
                    oConfigModel.setProperty(
                        "/type",
                        sNewType
                    );

                } else {

                    // Revert selection
                    if (sNewType === "Default") {
                        oCombo.setSelectedKey("Manual Entry");
                        this.getView()
                            .getModel("Config")
                            .setProperty("/type", "Manual Entry");
                    } else {
                        oCombo.setSelectedKey("Default");
                        this.getView()
                            .getModel("Config")
                            .setProperty("/type", "Default");
                    }
                }

            }.bind(this)
        }
    );
},
        onValuationTypeChange: function (oEvent) {

            var oSelectedItem = oEvent.getParameter("selectedItem");

            if (!oSelectedItem) {
                return;
            }

            var oValuation = oSelectedItem
                .getBindingContext("Supplier")
                .getObject();

            var oRowContext = oEvent
                .getSource()
                .getBindingContext();

            var sPath = oRowContext.getPath();

            oRowContext.getModel().setProperty(
                sPath + "/valuationType",
                oValuation.InventoryValuationType
            );
            console.log(
                oRowContext.getModel().getProperty(sPath)
            );
            var oModel = oRowContext.getModel();

            var sMaterial = oModel.getProperty(sPath + "/material");
            var sBatch = oModel.getProperty(sPath + "/valuationType");

            // Silent exit (no error, no popup)
            if (!sMaterial || !sBatch) {
                return;
            }
            console.log(oModel.getProperty(sPath));
            this._fetchAllCostInputs(oModel, sPath)
                .then((aResults) => {

                    this._calculateAllValues(oModel, sPath, aResults);
                    this._calculateAllItems(oModel);

                })
                .catch((err) => {

                    let sErrorMessage = "Cost calculation failed";

                    try {

                        // OData V2 error response
                        const oErrorResponse = JSON.parse(err.responseText);

                        sErrorMessage =
                            oErrorResponse?.error?.message?.value ||
                            sErrorMessage;

                    } catch (e) {

                        console.error("Error parsing backend message", e);

                    }

                    sap.m.MessageBox.error(sErrorMessage);

                });
        },

        _fetchAllCostInputs: function (oLocalModel, sPath) {

            var sMaterial = oLocalModel.getProperty(sPath + "/material");
            var sBatch = oLocalModel.getProperty(sPath + "/valuationType");

            if (!sMaterial || !sBatch) {
                return Promise.reject("Missing input");
            }

            var oStockModel = this.getOwnerComponent().getModel("MaterialStock");
            var oGRModel = this.getOwnerComponent().getModel("MaterialDocument");
            var oPriceModel = this.getOwnerComponent().getModel("ProductValuation");

            // 1. INVENTORY
            var pInventory = new Promise((resolve, reject) => {

                oStockModel.read(
                    "/A_MaterialStock('" + sMaterial + "')/to_MatlStkInAcctMod",
                    {
                        filters: [
                            new sap.ui.model.Filter("Batch", "EQ", sBatch),
                            new sap.ui.model.Filter("Plant", "EQ", "1000")
                        ],
                        success: resolve,
                        error: reject
                    }
                );
            });

            // 2. GR
            var pGR = new Promise((resolve, reject) => {

                oGRModel.read("/A_MaterialDocumentItem", {
                    filters: [
                        new sap.ui.model.Filter("Material", "EQ", sMaterial),
                        new sap.ui.model.Filter("Batch", "EQ", sBatch),
                        new sap.ui.model.Filter("Plant", "EQ", "1000"),
                        new sap.ui.model.Filter("GoodsMovementType", "EQ", "101")
                    ],
                    success: resolve,
                    error: reject
                });
            });

            // 3. PRICE
            var pPrice = new Promise((resolve, reject) => {

                oPriceModel.read(
                    "/A_ProductValuation(Product='" +
                    sMaterial +
                    "',ValuationArea='1000',ValuationType='" +
                    sBatch +
                    "')",
                    {
                        success: resolve,
                        error: reject
                    }
                );
            });

            return Promise.all([pInventory, pGR, pPrice]);
        },

        _calculateAllValues: function (oLocalModel, sPath, aResults) {

            // -----------------------------
            // RAW API RESULTS
            // -----------------------------
            var oInventoryRes = aResults[0];
            var oGRRes = aResults[1];
            var oPriceRes = aResults[2];

            // Inventory
            var oInventory = (oInventoryRes.results && oInventoryRes.results[0]) || oInventoryRes;

            // GR
            var oGR = (oGRRes.results && oGRRes.results[0]) || oGRRes;

            // Price
            var oPrice = oPriceRes || {};

            // -----------------------------
            // EXTRACT VALUES
            // -----------------------------

            var fInventoryQty = parseFloat(
                oInventory.MatlWrhsStkQtyInMatlBaseUnit || 0
            );

            var fInventoryUOM = oInventory.MaterialBaseUnit || "";

            var fGRQty = parseFloat(
                oGR.QuantityInEntryUnit || 0
            );

            var fGRUOM = oGR.EntryUnit || "";

            var fUnitPrice = parseFloat(
                oPrice.MovingAveragePrice || 0
            );

            var sCurrency = oPrice.Currency || "";

            // -----------------------------
            // UPDATE MODEL (CORE FIX)
            // -----------------------------

            oLocalModel.setProperty(
                sPath + "/inventoryQuantity",
                fInventoryQty
            );

            oLocalModel.setProperty(
                sPath + "/inventoryQuantityUnit",
                fInventoryUOM
            );

            oLocalModel.setProperty(
                sPath + "/grQuantity",
                fGRQty
            );

            oLocalModel.setProperty(
                sPath + "/grQuantityUnit",
                fGRUOM
            );

            oLocalModel.setProperty(
                sPath + "/unitPrice",
                parseFloat(fUnitPrice).toFixed(2)
            );

            oLocalModel.setProperty(
                sPath + "/currency",
                sCurrency
            );

            // -----------------------------
            // OPTIONAL: Derived values
            // -----------------------------

            var fInventoryValue = fInventoryQty * fUnitPrice;

            oLocalModel.setProperty(
                sPath + "/inventoryValue",
                parseFloat(fInventoryValue).toFixed(2)
            );

            console.log("Inventory Qty:", fInventoryQty);
            console.log("GR Qty:", fGRQty);
            console.log("Unit Price:", fUnitPrice);
        },
        onAmountChange: function () {
            var oModel = this.getView().getModel();

            var aItems = oModel.getProperty("/items") || [];

            if (aItems.length > 0) {
                this._calculateAllItems(oModel);
            }
        },

        
onLandingCostLiveChange: function (oEvent) {

    var oInput = oEvent.getSource();

    if (!oInput.data("oldValue")) {
        oInput.data(
            "oldValue",
            oInput.getValue()
        );
    }
},
        onLandingCostChange: function (oEvent) {

                var oInput = oEvent.getSource();


    var oContext = oEvent.getSource().getBindingContext();
    var oModel = oContext.getModel();
    var sPath = oContext.getPath();

    var item = oModel.getProperty(sPath);

       var fPrevious =
        parseFloat(oInput.data("oldValue") || 0);

    // Header amount
    var fHeaderAmount = parseFloat(
        oModel.getProperty("/header/amount") || 0
    );

    // Total manual landing cost
    var aItems = oModel.getProperty("/items") || [];

    var fTotal  = aItems.reduce(function (sum, row) {
        return sum + parseFloat(row.landingCost || 0);
    }, 0);

   if (fTotal > fHeaderAmount) {

        sap.m.MessageBox.error(
            "Total Landing Cost exceeds Header Amount."
        );

        oModel.setProperty(
            sPath + "/landingCost",
            fPrevious
        );

        return;
    }

    // save current value as previous value
    oInput.data(
        "oldValue",
        item.landingCost
    );

    // Current row values
    var fGR = parseFloat(item.grQuantity || 0);
    var fInvQty = parseFloat(item.inventoryQuantity || 0);
    var fUnitPrice = parseFloat(item.unitPrice || 0);
    var fLandingCost = parseFloat(item.landingCost || 0);

    // Inventory Amount
    var fIA =
        (fInvQty / (fGR || 1)) * fLandingCost;

    // COGS
    var fCOGS =
        fLandingCost - fIA;

    // Inventory Balance
    var fInventoryBalance =
        fInvQty * fUnitPrice;

    // New Inventory Price
    var fNewPrice =
        (fInventoryBalance + fIA) /
        (fInvQty || 1);

    // Update only edited row
    oModel.setProperty(
        sPath + "/inventoryAmount",
        fIA.toFixed(2)
    );

    oModel.setProperty(
        sPath + "/cogs",
        fCOGS.toFixed(2)
    );

    oModel.setProperty(
        sPath + "/inventoryBalance",
        fInventoryBalance.toFixed(2)
    );

    oModel.setProperty(
        sPath + "/newInventoryPrice",
        fNewPrice.toFixed(2)
    );
},
       
        _calculateAllItems: function (oModel) {

            var aItems = oModel.getProperty("/items") || [];

            var fFTGR = this._getFTGR(oModel);   // TOTAL GR

            var fHeaderAmount = parseFloat(
                oModel.getProperty("/header/amount") || 0
            );

            if (fFTGR === 0) {
                sap.m.MessageBox.error("FTGR is zero");
                return;
            }

              var sType = this.getView()
        .getModel("Config")
        .getProperty("/type");

            var fSumIA = 0;
            var fSumCOGS = 0;

            // -----------------------------
            // LOOP EACH ITEM
            // -----------------------------
            aItems.forEach(function (item) {

                var fGR = parseFloat(item.grQuantity || 0);
                var fInvQty = parseFloat(item.inventoryQuantity || 0);
                var fUnitPrice = parseFloat(item.unitPrice || 0);

                  var fLandingCost;

        // Default -> auto calculate
        if (sType === "Default") {
            fLandingCost =
                fHeaderAmount * (fGR / (fFTGR || 1));

            item.landingCost =
                parseFloat(fLandingCost).toFixed(2);
        }
        // Manual Entry -> keep entered value
        else {
            fLandingCost =
        parseFloat(item.landingCost || 0);

    item.landingCost =
        fLandingCost.toFixed(2);
        }

                // -------------------------
                // INVENTORY AMOUNT (IA)
                // (Inventory / GR) * Landing Cost
                // -------------------------
                var fIA =
                    (fInvQty / (fGR || 1)) * fLandingCost;
                // -------------------------
                // COGS
                // -------------------------
                var fCOGS = fLandingCost - fIA;

                // -------------------------
                // NEW PRICE
                // (Balance + IA) / Inventory Qty
                // -------------------------
                var fInventoryBalance =
                    fInvQty * fUnitPrice;

                var fNewPrice =
                    (fInventoryBalance + fIA) /
                    (fInvQty || 1);

                // -------------------------
                // WRITE BACK
                // -------------------------
                item.landingCost = parseFloat(fLandingCost).toFixed(2);
                item.inventoryAmount = parseFloat(fIA).toFixed(2);
                item.cogs = parseFloat(fCOGS).toFixed(2);
                item.inventoryBalance = parseFloat(fInventoryBalance).toFixed(2);
                item.newInventoryPrice = parseFloat(fNewPrice).toFixed(2);

                // -------------------------
                // SUMS
                // -------------------------
                fSumIA += fIA;
                fSumCOGS += fCOGS;
            });

            // -----------------------------
            // UPDATE MODEL
            // -----------------------------
            oModel.setProperty("/items", aItems);

            oModel.setProperty("/summary/FTGR", fFTGR);
            oModel.setProperty("/summary/sumIA", fSumIA);
            oModel.setProperty("/summary/sumCOGS", fSumCOGS);

            console.log("FTGR:", fFTGR);
            console.log("SUM IA:", fSumIA);
            console.log("SUM COGS:", fSumCOGS);

        },
        // ==========================================
        // GL ACCOUNT
        // ==========================================

        onGLAccountChange: function (oEvent) {

            var oSelectedItem = oEvent.getParameter("selectedItem");
            if (!oSelectedItem) {
                return;
            }

            var oGL = oSelectedItem
                .getBindingContext("Supplier")
                .getObject();

            var oRowContext = oEvent
                .getSource()
                .getBindingContext();

            var sPath = oRowContext.getPath();

            oRowContext.getModel().setProperty(
                sPath + "/glAccount",
                oGL.GLAccount
            );


            console.log(
                oRowContext.getModel().getProperty(sPath)
            );
        },

        // ==========================================
        // WBS ELEMENT
        // ==========================================

        onWBSElementChange: function (oEvent) {

            var oSelectedItem = oEvent.getParameter("selectedItem");

            if (!oSelectedItem) {
                return;
            }

            var oWBS = oSelectedItem
                .getBindingContext("Supplier")
                .getObject();

            var oRowContext = oEvent
                .getSource()
                .getBindingContext();

            var sPath = oRowContext.getPath();

            oRowContext.getModel().setProperty(
                sPath + "/wbsElement",
                oWBS.WBSElement
            );

            oRowContext.getModel().setProperty(
                sPath + "/wbsDescription",
                oWBS.WBSDescription
            );

            console.log(
                oRowContext.getModel().getProperty(sPath)
            );
        },



        // ==========================================
        // ADD ITEM
        // ==========================================


        onAddItem: function () {

            //this._postCustom();

            if (!this.validateHeaderFields()) {

                MessageBox.error("Fill all required fields");

                return;
            }
            var oModel = this.getView().getModel();

            var aItems = oModel.getProperty("/items");


            // Header reference
            var sHeaderRef = oModel.getProperty("/header/reference");

            // Incremental number
            var iNext = aItems.length + 1;

            // Final reference => HEADERREF-1, HEADERREF-2 ...
            var sItemRef = sHeaderRef + "-" + iNext;

            aItems.push(
                {
                    material: "",
                    materialName: "",

                    valuationType: "",   // Vessel / Batch

                    grQuantity: "",
                    grQuantityUnit: "",

                    inventoryQuantity: "",
                    inventoryQuantityUnit: "",

                    unitPrice: "",
                    currency: "",

                    landingCost: "",
                    inventoryAmount: "",
                    cogs: "",

                    inventoryBalance: "",
                    newInventoryPrice: "",

                    glAccount: "",
                    wbsElement: "",

                    reference: sItemRef
                });


            oModel.setProperty("/items", aItems);
        },

        _getFTGR: function (oModel) {

            var aItems = oModel.getProperty("/items") || [];

            return aItems.reduce(function (sum, item) {

                return sum + parseFloat(item.grQuantity || 0);

            }, 0);
        },
        // ==========================================
        // DELETE
        // ==========================================
        onDeleteItem: function () {
            var oTable = this.getView().byId("dialogTable");
            var oModel = this.getView().getModel();
            var aItems = oModel.getProperty("/items");

            var aSelectedItems = oTable.getSelectedItems();

            var aIndexes = aSelectedItems.map(function (oItem) {
                return parseInt(oItem.getBindingContext().getPath().split("/")[2]);
            });

            var aFiltered = aItems.filter(function (item, index) {
                return !aIndexes.includes(index);
            });

            oModel.setProperty("/items", aFiltered);
             oTable.removeSelections(true);
        },

        // ==========================================
        // VALIDATION
        // ==========================================
        validateHeaderFields: function () {
            const oView = this.getView();

            // Get controls
            const oSupplier = oView.byId("idSupplier");
            const oAmount = oView.byId("idAmount");
            const oPostingDate = oView.byId("idPostingdate");
            const oReference = oView.byId("idReference");

            let bValid = true;

            // Supplier validation
            if (!oSupplier.getSelectedKey()) {
                oSupplier.setValueState("Error");
                oSupplier.setValueStateText("Supplier is required");
                bValid = false;
            } else {
                oSupplier.setValueState("None");
            }

            // Amount validation
            if (!oAmount.getValue()) {
                oAmount.setValueState("Error");
                oAmount.setValueStateText("Amount is required");
                bValid = false;
            } else {
                oAmount.setValueState("None");
            }

            // Posting Date validation
            if (!oPostingDate.getValue()) {
                oPostingDate.setValueState("Error");
                oPostingDate.setValueStateText("Posting Date is required");
                bValid = false;
            } else {
                oPostingDate.setValueState("None");
            }

            // Reference validation
            if (!oReference.getValue()) {
                oReference.setValueState("Error");
                oReference.setValueStateText("Reference is required");
                bValid = false;
            } else {
                oReference.setValueState("None");
            }

            return bValid;
        },

        // ==========================================
        // POST
        // ==========================================
_checkDuplicateReference: function () {

        var oView = this.getView();


    var sReference = this.getView()
        .getModel()
        .getProperty("/header/reference");
           var oReferenceInput =
        oView.byId("idReference");

    if (!sReference) {
        return Promise.resolve();
    }

    var oModel = this.getOwnerComponent()
        .getModel("LandingCost");

           // Clear previous error
    oReferenceInput.setValueState("None");
    oReferenceInput.setValueStateText("");

    // Show busy indicator
    oView.setBusy(true);
    return new Promise(function (resolve, reject) {

        oModel.read("/ZI_LANDING_COST", {

            filters: [
                new sap.ui.model.Filter(
                    "Reference",
                    sap.ui.model.FilterOperator.EQ,
                    sReference
                )
            ],

            success: function (oData) {
                  // Remove busy indicator
                oView.setBusy(false);

                if (
                    oData.results &&
                    oData.results.length > 0
                ) {

                   
 oReferenceInput.setValueState("Error");

                    oReferenceInput.setValueStateText(
                        "Duplicate entry found for Landing Cost."
                    );
                    reject({
                        message:
                            "Duplicate entry found for Landing Cost."
                    });

                } else {

                      oReferenceInput.setValueState("None");

                    oReferenceInput.setValueStateText("");
                    resolve();
                }
            },

            error: function (oError) {
                  // Remove busy indicator
                oView.setBusy(false);

                sap.m.MessageBox.error(
                    "Error while validating Reference."
                );

                reject(oError);
            }
        });

    });
},

        onPost: async function () {

               var oModel = this.getView().getModel();

            try {

                // -----------------------------
                // VALIDATE HEADER
                // -----------------------------
                if (!this.validateHeaderFields()) {

                    sap.m.MessageBox.error(
                        "Fill all required fields"
                    );

                    return;
                }

              


                  // ==========================
        // ITEM VALIDATION
        // ==========================
        var aItems = oModel.getProperty("/items") || [];

        if (aItems.length === 0) {
            MessageBox.error(
                "Please add at least one item."
            );
            return;
        }

       

                        await this._checkDuplicateReference();

        for (var i = 0; i < aItems.length; i++) {

            var item = aItems[i];

            if (!item.material) {
                MessageBox.error(
                    "Material is mandatory in row " +
                    (i + 1)
                );
                return;
            }

            if (!item.valuationType) {
                MessageBox.error(
                    "Valuation Type is mandatory in row " +
                    (i + 1)
                );
                return;
            }
  if (!item.glAccount) {
                MessageBox.error(
                    "GL Account is mandatory in row " +
                    (i + 1)
                );
                return;
            }

            if (!item.wbsElement) {
                MessageBox.error(
                    "WBS Element is mandatory in row " +
                    (i + 1)
                );
                return;
            }

            if (
                !item.landingCost ||
                parseFloat(item.landingCost) <= 0
            ) {
                MessageBox.error(
                    "Landing Cost is mandatory in row " +
                    (i + 1)
                );
                return;
            }
        }

                var oData = oModel.getData();

                console.log("Header:", oData.header);

                console.log("Items:", oData.items);

                // -----------------------------
                // 1. INVENTORY POSTING
                // -----------------------------

                
                var oInventoryResult =
                    await this.onPostInventoryPriceForAllItems();

                console.log(
                    "Inventory Result",
                    oInventoryResult
                );

                // -----------------------------
                // VALIDATE MATERIAL LEDGER DOC
                // -----------------------------
                var bValidInventory = true;

                if (!oInventoryResult ||
                    !Array.isArray(oInventoryResult) ||
                    oInventoryResult.length === 0) {

                    bValidInventory = false;
                }

                if (bValidInventory) {

                    bValidInventory =
                        oInventoryResult.every(function (item) {

                            return item &&
                                item.InventoryPriceChange &&
                                item.InventoryPriceChange
                                    .MaterialLedgerDocument;
                        });
                }

                // STOP IF NO ML DOCUMENT
                if (!bValidInventory) {

                    sap.m.MessageBox.error(
                        "Material Ledger Document missing. Supplier Invoice will not be posted."
                    );

                    return;
                }

                // -----------------------------
                // 2. SUPPLIER INVOICE
                // -----------------------------
                var oSupplierResult =
                    await this.onPostSupplierInvoice();

                console.log(
                    "Supplier Result",
                    oSupplierResult
                );

                // -----------------------------
                // VALIDATE SUPPLIER INVOICE
                // -----------------------------
                if (!oSupplierResult ||
                    !oSupplierResult.SupplierInvoice) {

                    sap.m.MessageBox.error(
                        "Supplier Invoice not created."
                    );

                    return;
                }

                // -----------------------------
                // 3. POST CUSTOM TABLE
                // -----------------------------
                this._postCustom(
                    oInventoryResult,
                    oSupplierResult
                );

                // -----------------------------
                // 4. SUCCESS MESSAGE
                // -----------------------------

                var aMLDocs = oInventoryResult.map(function (item) {

                    return item.InventoryPriceChange
                        .MaterialLedgerDocument;
                });

                var sSupplierInvoice =
                    oSupplierResult.SupplierInvoice;

                sap.m.MessageBox.success(

                    "Landing Cost Posted Successfully\n\n" +

                    "Supplier Invoice:\n" +
                    sSupplierInvoice +

                    "\n\n" +

                    "Material Ledger Documents:\n" +
                    aMLDocs.join("\n")
                );

            } catch (e) {

                console.log("POST ERROR", e);

                sap.m.MessageBox.error(
                    e.message || "Posting Failed"
                );
            }
        },

        _postCustom: function (
            oInventoryResult,
            oSupplierResult
        ) {

            var oView = this.getView();

            var oLocalModel = oView.getModel();

            var aItems =
                oLocalModel.getData().items || [];

            var oHeader =
                oLocalModel.getData().header || {};

            var oModel =
                oView.getModel("LandingCost");

            var that = this;

            // -----------------------------
            // DATE FORMAT
            // -----------------------------
            var oPostingDate = new Date(
                oHeader.postingDate
            );

            // -----------------------------
            // LOOP ALL ITEMS
            // -----------------------------
            aItems.forEach(function (item, index) {

                // Inventory response for same item
                var oInventoryData =
                    oInventoryResult[index];

                // Material Ledger Document
                var sMLDoc =
                    oInventoryData
                        .InventoryPriceChange
                        .MaterialLedgerDocument;

                // -----------------------------------
                // PAYLOAD
                // -----------------------------------
                var oPayload = {

                      Reference:
        oHeader.reference,

    ItemReference:
        item.reference,
                    PostingDate: oPostingDate,

                    Supplier:
                        oHeader.supplier,
                    Material:
                        item.material
        .toString()
        .padStart(18, "0"),

                    ValuationType:
                        item.valuationType,

                    GoodsReceiptDate:
                        oPostingDate,

                    Baseuom:
                        item.grQuantityUnit,
InventoryQty:item.inventoryQuantity.toString(),
                    Goodsreceiptqty:
                        item.grQuantity.toString(),

                    MaterialDocument:
                        sMLDoc,

                    LandingCostDocument:
                        oSupplierResult.SupplierInvoice,
                        WBSElement:item.wbsElement,

                    Currency:
                        item.currency,

                    LandingCostAmount:
    parseFloat(item.landingCost || 0).toFixed(2),
                    InventoryAmount:
                        item.inventoryAmount,

                    OldMaterialPrice:
                        item.unitPrice,

                    NewMaterialPrice:
                        item.newInventoryPrice,

                    LandingCostPerUnit:
                        (
                            parseFloat(item.newInventoryPrice || 0) -
                            parseFloat(item.unitPrice || 0)
                        ).toFixed(2),

                    MaterialCostGl:
                        "21720012",

                    CogsGl:
                        item.glAccount,

                    CogsGlAmount:
                        item.cogs
                };

                console.log(
                    "LANDING COST PAYLOAD",
                    oPayload
                );

                // -----------------------------------
                // CREATE
                // -----------------------------------
                oModel.create("/ZI_LANDING_COST", oPayload, {

                    success: function (oData) {

                        console.log(
                            "LANDING COST SUCCESS",
                            oData
                        );
                    },

                    error: function (oError) {

                        console.log(
                            "LANDING COST ERROR",
                            oError
                        );

                        var sMessage =
                            "Error while creating Landing Cost";

                        try {

                            sMessage = JSON.parse(
                                oError.responseText
                            ).error.message.value;

                        } catch (e) { }

                        sap.m.MessageBox.error(
                            "Material: " +
                            item.material +
                            "\n\n" +
                            sMessage
                        );
                    }
                });
            });


        },

        onPostSupplierInvoice: function () {

            var oView = this.getView();

            var oModel =
                this.getOwnerComponent().getModel("SUPPLIERINVOICE");

            var oLocalModel = oView.getModel();

            var aItems =
                oLocalModel.getProperty("/items") || [];

            var sHeaderAmount =
                oLocalModel.getProperty("/header/amount") || "0";

            var fHeaderAmount =
                parseFloat(sHeaderAmount || 0);

            oModel.setUseBatch(false);

            // -----------------------------
            // BUILD GL ITEMS
            // -----------------------------
            var aGLItems = [];

            var iItemNo = 1;

            var fTotalGLAmount = 0;

            var iLastCOGSIndex = -1;

            aItems.forEach(function (item) {

                var fIA =
                    parseFloat(item.inventoryAmount || 0);

                var fCOGS =
                    parseFloat(item.cogs || 0);

                var sItemGL =
                    item.glAccount || "54083000";

                // INVENTORY
                if (fIA > 0) {

                    aGLItems.push({

                        SupplierInvoiceItem:
                            iItemNo.toString(),

                        GLAccount: "21720012",

                        SupplierInvoiceItemAmount:
                            fIA.toFixed(2),

                        DebitCreditCode: "S",

                        TaxCode: "I0",

                        WBSElement:
                            item.wbsElement || "",

                        TaxJurisdiction: "7700000000",

                        DocumentCurrency: "USD",

                        SupplierInvoiceItemText:
                            item.reference
                    });

                    fTotalGLAmount += fIA;

                    iItemNo++;
                }

                // COGS
                if (fCOGS > 0) {

                    aGLItems.push({

                        SupplierInvoiceItem:
                            iItemNo.toString(),

                        GLAccount: sItemGL,

                        SupplierInvoiceItemAmount:
                            fCOGS.toFixed(2),

                        DebitCreditCode: "S",

                        TaxCode: "I0",

                        WBSElement:
                            item.wbsElement || "",

                        TaxJurisdiction: "7700000000",

                        DocumentCurrency: "USD",

                        SupplierInvoiceItemText:
                            item.reference
                    });

                    fTotalGLAmount += fCOGS;

                    iLastCOGSIndex =
                        aGLItems.length - 1;

                    iItemNo++;
                }
            });

            // -----------------------------
            // ROUNDING
            // -----------------------------
            var fDifference =
                +(fHeaderAmount - fTotalGLAmount).toFixed(2);

            if (fDifference !== 0 &&
                iLastCOGSIndex !== -1) {

                var fLastCOGS =
                    parseFloat(
                        aGLItems[iLastCOGSIndex]
                            .SupplierInvoiceItemAmount
                    );

                fLastCOGS += fDifference;

                aGLItems[iLastCOGSIndex]
                    .SupplierInvoiceItemAmount =
                    fLastCOGS.toFixed(2);
            }

            var sPostingDate =
                oLocalModel.getProperty("/header/postingDate");

            if (!sPostingDate) {

                sap.m.MessageBox.error(
                    "Posting Date missing"
                );

                return Promise.reject(
                    "Posting Date missing"
                );
            }

            var oFormatter =
                sap.ui.core.format.DateFormat.getDateInstance({
                    pattern: "yyyy-MM-dd"
                });

            var oDate =
                oFormatter.parse(sPostingDate);

            // -----------------------------
            // PAYLOAD
            // -----------------------------
            var oPayload = {

                CompanyCode: "1000",

                DueCalculationBaseDate: oDate,

                DocumentDate: oDate,

                PostingDate: oDate,

                SupplierInvoiceIDByInvcgParty:
                    oLocalModel.getProperty(
                        "/header/reference"
                    ),

                DocumentHeaderText:
                    oLocalModel.getProperty(
                        "/header/reference"
                    ),

                InvoicingParty:
                    oLocalModel.getProperty(
                        "/header/supplier"
                    ),

                DocumentCurrency: "USD",

                InvoiceGrossAmount:
                    fHeaderAmount.toFixed(2),

                to_SupplierInvoiceItemGLAcct:
                    aGLItems
            };

            console.log("SUPPLIER PAYLOAD", oPayload);

            // -----------------------------
            // RETURN PROMISE
            // -----------------------------
            return new Promise(function (resolve, reject) {

                oModel.create("/A_SupplierInvoice", oPayload, {

                    success: function (oData) {

                        console.log(
                            "SUPPLIER SUCCESS",
                            oData
                        );

                         

                        resolve(oData);
                    },

                    error: function (oError) {

                        console.log(
                            "SUPPLIER ERROR",
                            oError
                        );

                        var sMessage =
                            "Supplier Invoice Posting Failed";

                        try {

                            var oResponse = JSON.parse(
                                oError.responseText
                            );

                            sMessage =
                                oResponse.error.message.value;

                        } catch (e) {

                            console.log("Parse Error", e);
                        }

                        // Display detailed message
                        sap.m.MessageBox.error(

                            "Supplier: " +
                            oLocalModel.getProperty("/header/supplier") +

                            "\nReference: " +
                            oLocalModel.getProperty("/header/reference") +

                            "\n\n" +

                            sMessage
                        );

                        reject({

                            supplier:
                                oLocalModel.getProperty("/header/supplier"),

                            reference:
                                oLocalModel.getProperty("/header/reference"),

                            message: sMessage,

                            response: oError
                        });
                    }
                });
            });
        },
        onPostInventoryPriceForAllItems: function () {

            var oView = this.getView();

            var oModel = oView.getModel();

            var aItems = oModel.getProperty("/items") || [];

            var oAPIModel =
                this.getOwnerComponent().getModel("MaterialValuation");

            var sPostingDate =
                oModel.getProperty("/header/postingDate");

            if (!sPostingDate) {

                sap.m.MessageBox.error("Posting Date missing");

                return Promise.reject("Posting Date missing");
            }

            var oFormatter =
                sap.ui.core.format.DateFormat.getDateInstance({
                    pattern: "yyyy-MM-dd"
                });

            var oDate = oFormatter.parse(sPostingDate);

            oView.setBusy(true);

            var aPromises = [];

            aItems.forEach(function (item) {

                if (!item.material || !item.valuationType) {
                    return;
                }

                var oPromise = new Promise(function (resolve, reject) {

                    oAPIModel.callFunction("/InventoryPriceChange", {

                        method: "POST",

                        urlParameters: {

                            Currency: "USD",

                            CurrencyRole: "10",

                            Material: item.material,

                            InventoryPrice:
                                parseFloat(item.newInventoryPrice),

                            PostingDate: oDate,

                            MaterialPriceUnitQty: 1,

                            ValuationArea: "1000",

                            InventoryValuationType:
                                item.valuationType
                        },

                        success: function (oData,oResponse) {

                             var sSapMessage =
                oResponse.headers["sap-message"];

            if (sSapMessage) {

                var oMsg = JSON.parse(sSapMessage);

                if (oMsg.code === "CKPRCH/046") {

                    reject({
                        material: item.material,
                        valuationType: item.valuationType,
                        message: oMsg.message
                    });

                    return;
                }
            }

                            resolve(oData);
                        },

                        error: function (oError) {

                            console.log("FULL ERROR", oError);

                            var sErrorMessage =
                                "Inventory Price Posting Failed";

                            try {

                                var oResponse = JSON.parse(
                                    oError.responseText
                                );

                                sErrorMessage =
                                    oResponse.error.message.value;

                            } catch (e) {

                                console.log("Parse Error", e);
                            }

                            reject({
                                material: item.material,
                                valuationType: item.valuationType,
                                message: sErrorMessage
                            });
                        }
                    });
                });

                aPromises.push(oPromise);
            });

            return Promise.all(aPromises)

                .then(function (results) {

                    return results;
                })

                .catch(function (err) {

                    console.log("Inventory Error", err);

                    sap.m.MessageBox.error(

                        "Material: " + err.material + "\n" +
                        "Valuation Type: " + err.valuationType + "\n\n" +
                        err.message
                    );

                    throw err;
                })

                .finally(function () {

                    oView.setBusy(false);
                });
        },




        onCancel: function () {

            var oModel = this.getView().getModel();

            // -----------------------------
            // RESET HEADER
            // -----------------------------
            oModel.setProperty("/header", {
                supplier: "",
                supplierName: "",
                amount: "",
                postingDate: "",
                reference: ""
            });

            // -----------------------------
            // RESET ITEMS
            // -----------------------------
            oModel.setProperty("/items", []);

            // -----------------------------
            // RESET SUMMARY (if exists)
            // -----------------------------
            if (oModel.getProperty("/summary")) {
                oModel.setProperty("/summary", {
                    FTGR: 0,
                    sumIA: 0,
                    sumCOGS: 0
                });
            }

            // -----------------------------
            // RESET UI VALIDATION STATES
            // -----------------------------
            var oView = this.getView();

            var aFields = [
                "idSupplier",
                "idAmount",
                "idPostingdate",
                "idReference"
            ];

            aFields.forEach(function (sId) {

                var oControl = oView.byId(sId);

                if (oControl) {
                    oControl.setValueState("None");
                    oControl.setValueStateText("");
                    oControl.setValue("");
                }
            });

            // -----------------------------
            // SUCCESS MESSAGE
            // -----------------------------
            //sap.m.MessageToast.show("Form reset successfully");
        }
    });
});