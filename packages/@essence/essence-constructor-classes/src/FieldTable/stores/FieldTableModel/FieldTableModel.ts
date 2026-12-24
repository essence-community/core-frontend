
import {
    deepChange,
    deepFind,
    i18next,
    isEmpty,
    parseMemoize,
    toString,
} from "@essence-community/constructor-share/utils";
import {
    VAR_RECORD_ID,
    VAR_RECORD_PARENT_ID,
    VAR_RECORD_MASTER_ID,
    VAR_RECORD_PAGE_OBJECT_ID,
    VAR_RECORD_DISPLAYED,
    VAR_RECORD_JN_TOTAL_CNT,
    VALUE_SELF_FIRST,
    loggerRoot,
    VAR_RECORD_NAME,
    VALUE_SELF_ALWAYSFIRST,
} from "@essence-community/constructor-share/constants";
import {
    IPageModel,
    IBuilderConfig,
    IRecordsModel,
    IRecord,
    IStoreBaseModelProps,
    FieldValue,
    ICkId,
    IHandlerOptions,
    IBuilderMode,
} from "@essence-community/constructor-share/types";
import {StoreBaseModel, RecordsModel} from "@essence-community/constructor-share/models";

import {computed, observable, action, IObservableArray} from "mobx";
import {IField, IForm} from "@essence-community/constructor-share/Form";
import {prepareArrayValues, getRestoredRecords, getRestoreValue} from "../../utils";
import {IFieldTableModel} from "./FieldTableModel.types";

interface IFieldTableModelProps extends IStoreBaseModelProps {
    field: IField;
    form: IForm;
}

const HEIGHT_GRID = "210px";
const loggerInfo = loggerRoot.extend("FieldTableModel");

const clearChildStores = ({pageStore, bc}: {pageStore: IPageModel; bc: IBuilderConfig}) => {
    pageStore.stores.forEach((store) => {
        if (store.bc && store.bc[VAR_RECORD_MASTER_ID] === bc[VAR_RECORD_PAGE_OBJECT_ID]) {
            store.clearStoreAction();
            if (store.clearAction) {
                store.clearAction();
            }

            if (store.recordsStore) {
                store.recordsStore.recordsAll = [];
                store.recordsStore.recordsState = {
                    isUserReload: false,
                    records: [],
                    status: "clear",
                };
            }
        }
    });
};

export class FieldTableModel extends StoreBaseModel implements IFieldTableModel {
    declare recordsStore: IRecordsModel;

    gridBc: IBuilderConfig;

    valueFields: Array<[string, string]>;

    valueField: string;

    @observable
    accessor field: IField;

    form: IForm;

    builderConfigs: IBuilderConfig[];

    @computed
    get gridId(): string {
        return `grid_${this.field.parentFieldKey ?
            this.field
                .key.slice(this.field.parentFieldKey.length + 1).split(".")[0] : ""
            }_${this.bc[VAR_RECORD_PAGE_OBJECT_ID]}`;
    }

    @computed
    get currentId(): string {
        return `field_${this.field.parentFieldKey ?
            this.field.key
                .slice(this.field.parentFieldKey.length + 1).split(".")[0] : ""
            }_${this.bc[VAR_RECORD_PAGE_OBJECT_ID]}`;
    }

    constructor(props: IFieldTableModelProps) {
        super(props);

        this.field = props.field;
        this.form = props.form;
        this.valueField = this.bc.valuefield?.[0]?.in || this.bc.idproperty || VAR_RECORD_ID;
        const gridId = this.gridId;

        if (this.bc.valuefield && this.bc.valuefield.length) {
            let valueField = "";

            this.valueFields = this.bc.valuefield.map(({in: keyIn, out}) => {
                const fieldKeyName = out || keyIn;

                if (!valueField && (fieldKeyName === this.bc.column || !out)) {
                    valueField = keyIn;
                }

                return [fieldKeyName, keyIn];
            });
            if (valueField) {
                this.valueField = valueField;
            }
        } else {
            this.valueFields = [[this.bc.column, this.valueField]];
        }

        this.recordsStore = new RecordsModel(this.bc, {
            applicationStore: this.pageStore.applicationStore,
            noLoadChilds: true,
            pageStore: this.pageStore,
            valueField: this.valueField,
        });

        this.builderConfigs = [
            {
                [VAR_RECORD_DISPLAYED]: "static:147bb56012624451971b35b1a4ef55e6",
                [VAR_RECORD_MASTER_ID]: gridId,
                [VAR_RECORD_NAME]: "select",
                [VAR_RECORD_PAGE_OBJECT_ID]: `btnok_${this.bc[VAR_RECORD_PAGE_OBJECT_ID]}`,
                [VAR_RECORD_PARENT_ID]: this.currentId,
                handler:
                    this.bc.collectionvalues === "array"
                        ? this.handlers.onSelectArrayAction
                        : this.handlers.onSelectAction,
                iconfont: "fa-check",
                iconfontname: "fa",
                onlyicon: true,
                readonly: false,
                reqsel: this.bc.collectionvalues === "array" ? undefined : true,
                type: "BTN",
                uitype: "11",
            },
            {
                [VAR_RECORD_DISPLAYED]: "static:64aacc431c4c4640b5f2c45def57cae9",
                [VAR_RECORD_NAME]: "close",
                [VAR_RECORD_PAGE_OBJECT_ID]: `btnban_${this.bc[VAR_RECORD_PAGE_OBJECT_ID]}`,
                [VAR_RECORD_PARENT_ID]: this.currentId,
                handler: "onCloseAction",
                iconfont: "fa-ban",
                iconfontname: "fa",
                onlyicon: true,
                readonly: false,
                type: "BTN",
                uitype: "11",
            },
        ];

        // Блокировка происходит на уровне поля
        this.gridBc = {
            ...this.bc,
            [VAR_RECORD_DISPLAYED]: undefined,
            [VAR_RECORD_PAGE_OBJECT_ID]: gridId,
            [VAR_RECORD_PARENT_ID]: this.currentId,
            columns: this.bc.columns?.map((childBc) => ({
                ...childBc,
                [VAR_RECORD_PAGE_OBJECT_ID]: this.field.parentFieldKey
                    ? `${childBc[VAR_RECORD_PAGE_OBJECT_ID]}_${this.field.key.slice(this.field.parentFieldKey.length + 1).split(".")[0]
                    }`
                    : childBc[VAR_RECORD_PAGE_OBJECT_ID],
                [VAR_RECORD_PARENT_ID]: gridId,
            })),
            datatype: undefined,
            disabled: undefined,
            disabledrules: undefined,
            filters: this.bc.filters?.map((childBc) => ({
                ...childBc,
                [VAR_RECORD_PAGE_OBJECT_ID]: this.field.parentFieldKey
                    ? `${childBc[VAR_RECORD_PAGE_OBJECT_ID]}_${this.field.key.slice(this.field.parentFieldKey.length + 1).split(".")[0]
                    }`
                    : childBc[VAR_RECORD_PAGE_OBJECT_ID],
                [VAR_RECORD_PARENT_ID]: gridId,
            })),
            getglobal: undefined,
            height:
                this.bc.pickerheight === undefined && this.bc.pagesize !== undefined
                    ? undefined
                    : this.bc.pickerheight ?? HEIGHT_GRID,
            hidden: undefined,
            hiddenrules: undefined,
            readonly: false,
            reqsel: undefined,
            setglobal: undefined,
            setrecordtoglobal: undefined,
            topbtn: this.builderConfigs,
            type: this.bc.datatype === "tree" ? "TREEGRID" : "GRID",
        };
    }

    @observable accessor selectedEntries: IObservableArray<[ICkId, IRecord]> = observable.array([], {deep: false});

    @computed get recordsGridStore(): IRecordsModel | undefined {
        const gridStore = this.pageStore.stores.get(this.gridId);

        return gridStore && gridStore.recordsStore;
    }

    @computed get selectedRecord(): IRecord | undefined {
        return this.recordsStore.selectedRecord;
    }

    @computed get selectedRecordValue(): FieldValue {
        return this.selectedRecord ? deepFind(this.selectedRecord, this.valueField)[1] : undefined;
    }

    @action
    setField = (field: IField) => {
        this.field = field;
    };

    @action
    setDefaultRecordAction = async (value?: FieldValue) => {
        if (this.bc.collectionvalues === "array") {
            if (
                Array.isArray(value) &&
                value.every((valDirty, idx) => {
                    return this.valueFields.every(([fieldName, valueField]) => {
                        const val =
                            typeof valDirty === "object" && valDirty !== null
                                ? deepFind(valDirty, fieldName)[1]
                                : valDirty;

                        return val !== deepFind(this.selectedEntries?.[idx]?.[1], valueField)[1];
                    });
                })
            ) {
                await this.recordsStore.searchAction(
                    {},
                    {
                        filter: this.valueFields.map(([fieldName, valueField]) => ({
                            operator: "in",
                            property: valueField,
                            value: getRestoreValue(value, fieldName),
                        })),
                    },
                );
                this.selectedEntries.replace(getRestoredRecords(value, this));
            }
        } else {
            const find = this.recordsStore.recordsState.records.find(
                (rec) => rec[this.valueField] === value || rec[this.recordsStore.recordId] === value,
            );

            if (!find) {
                await this.recordsStore.searchAction(
                    {},
                    value !== VALUE_SELF_FIRST
                        ? {
                            filter: [{operator: "eq", property: this.valueField, value}],
                            selectedRecordId: value as string,
                        }
                        : {},
                );
                if (this.recordsStore.selectedRecord) {
                    this.handleChangeRecord(this.recordsStore.selectedRecord);
                }
            }
        }
        this.setRecordToGlobal();
    };

    @action
    setRecordToGlobal = () => {
        if (this.bc.setrecordtoglobal) {
            this.pageStore.updateGlobalValues({
                [this.bc.setrecordtoglobal]:
                    this.bc.collectionvalues === "array"
                        ? this.selectedEntries.map((val) => val[1])
                        : this.recordsStore.selectedRecord || null,
            });
        }
    };

    @action
    clearAction = () => {
        const gridStore = this.pageStore.stores.get(this.gridId);

        if (gridStore && gridStore.recordsStore) {
            gridStore.recordsStore.clearRecordsAction();

            if (this.bc.collectionvalues === "array") {
                gridStore.recordsStore.selectedRecords.clear();
            }
        }

        if (this.bc.collectionvalues === "array") {
            this.selectedEntries.clear();
        }

        this.setRecordToGlobal();

        clearChildStores({bc: this.bc, pageStore: this.pageStore});
        // CORE-186 handleChangeRecord({}) не нужно вызывать, очистка полей происходит с помощью BuilderField

        this.recordsStore.clearRecordsAction();
    };

    handleChangeRecord = (record: IRecord, userChange = false, isSilentClear = false) => {
        let column = "";
        const patchValues: IRecord = {};

        if (this.valueFields && this.valueFields.length > 1) {
            let parentKey = "";

            if (this.field.key.indexOf(".") > -1) {
                const arrKey = this.field.key.split(".");

                parentKey = arrKey.slice(0, arrKey.length - 1).join(".");
            }

            this.valueFields.forEach(([fieldName, valueField]) => {
                if (fieldName === this.bc.column) {
                    column = valueField;

                    return;
                }
                deepChange(
                    patchValues,
                    `${parentKey ? `${parentKey}.` : ""}${fieldName}`,
                    deepFind(record, valueField)[1],
                );
            });
        } else if (this.valueFields && this.valueFields.length) {
            column = this.valueField;
        } else {
            column = this.recordsStore.recordId || VAR_RECORD_ID;
        }

        const value: FieldValue = deepFind(record, column)[1];

        if (userChange) {
            this.field.onChange(value);
            this.form.patch(patchValues, true);
        } else if (isEmpty(value) && !isSilentClear) {
            this.field.onClear();
        } else if (isEmpty(value) && isSilentClear) {
            this.field.clear();
        } else if (this.field.value !== value) {
            this.field.onChange(value);
            this.form.patch(patchValues, true);
        }
    };

    @action
    reloadStoreAction = async (conf) => {
        loggerInfo(i18next.t("static:58715205c88c4d60aac6bfe2c3bfa516"));

        if (!this.recordsStore.isLoading) {
            const selectedRecordId = isEmpty(this.field.value)
                ? null
                : this.recordsStore.selectedRecordValues[this.recordsStore.recordId];

            const res = await this.recordsStore.loadRecordsAction({
                childReload: conf.childReload,
                selectedRecordId:
                    selectedRecordId === null || typeof selectedRecordId === "object"
                        ? undefined
                        : (selectedRecordId as "string" | "number"),
            });

            if (
                selectedRecordId != this.recordsStore.selectedRecordValues[this.recordsStore.recordId] &&
                this.bc.defaultvalue !== VALUE_SELF_FIRST &&
                this.bc.defaultvalue !== VALUE_SELF_ALWAYSFIRST
            ) {
                this.field.onClear();
                this.selectedEntries.clear();
            }

            if (
                this.recordsStore.recordsState.records.length &&
                (this.bc.defaultvalue === VALUE_SELF_FIRST || this.bc.defaultvalue === VALUE_SELF_ALWAYSFIRST)
            ) {
                const id = this.recordsStore.recordsState.records[0][this.recordsStore.recordId];

                this.recordsStore.setSelectionAction(id);
                this.handleChangeRecord(this.recordsStore.recordsState.records[0]);
            }

            return res;
        }

        return Promise.resolve(undefined);
    };

    @action
    clearStoreAction = () => {
        if (this.recordsGridStore) {
            this.recordsGridStore.clearChildsStoresAction();
        }
        this.selectedEntries.clear();
        this.handleChangeRecord({}, false, true);
        this.field.clear();
    };

    @action
    restoreSelectedAction = (recordsStore: IRecordsModel) => {
        recordsStore.setSelectionsAction(this.selectedEntries.map(([, rec]) => rec));

        if (this.bc.collectionvalues === "array") {
            recordsStore.setRecordsAction(
                this.selectedEntries.map((args) => ({...args[1], [VAR_RECORD_JN_TOTAL_CNT]: 1})),
            );
        }
    };

    @action
    handleSelectArrayAction = (mode: IBuilderMode, btnBc: IBuilderConfig, {popoverCtx}: IHandlerOptions) => {
        const gridStore = this.pageStore.stores.get(this.gridId);

        if (gridStore && gridStore.recordsStore) {
            this.field.onChange(
                prepareArrayValues(this, gridStore.recordsStore.selectedRecords, this.recordsStore.recordId),
            );
            this.selectedEntries.clear();
            gridStore.recordsStore.selectedRecords.forEach((value, key) => {
                this.selectedEntries.push([key, value]);
            });
            this.recordsStore.setRecordsAction(this.selectedEntries.map(([, rec]) => rec));
            this.recordsStore.setSelectionsAction(this.selectedEntries.map(([, rec]) => rec));
            this.setRecordToGlobal();
        }

        if (popoverCtx) {
            popoverCtx.onClose();
        }

        return Promise.resolve(true);
    };

    @action
    handleSelectAction = (mode: IBuilderMode, btnBc: IBuilderConfig, {popoverCtx}: IHandlerOptions) => {
        const record = this.recordsGridStore && this.recordsGridStore.selectedRecord;

        if (record) {
            this.recordsStore.setRecordsAction([record]);
            this.recordsStore.setSelectionAction(record[this.recordsStore.recordId]);
            this.handleChangeRecord(record, true);
        }

        this.setRecordToGlobal();

        if (popoverCtx) {
            popoverCtx.onClose();
        }

        return Promise.resolve(true);
    };

    @action
    handleCloseAction = (mode: IBuilderMode, btnBc: IBuilderConfig, {popoverCtx}: IHandlerOptions) => {
        const recordsStore = this.pageStore.stores.get(this.gridId)?.recordsStore;

        if (recordsStore && this.bc.collectionvalues === "array") {
            this.recordsStore.setSelectionsAction(this.selectedEntries.map(([, rec]) => rec));
        }

        if (popoverCtx) {
            popoverCtx.onClose();
        }

        return Promise.resolve(true);
    };

    handleDbSelectAction = (mode: IBuilderMode, btnBc: IBuilderConfig, options: IHandlerOptions) => {
        if (this.bc.collectionvalues === "array") {
            // Skip db click for array
            return Promise.resolve(true);
        }

        return this.handleSelectAction(mode, btnBc, options);
    };

    handlers = {
        onCloseAction: this.handleCloseAction,
        onDoubleClick: this.handleDbSelectAction,
        onSelectAction: this.handleSelectAction,
        onSelectArrayAction: this.handleSelectArrayAction,
    };

    getLabel = (record: IRecord): string => {
        const [isExistDisplay, display] = deepFind(record, this.bc.displayfield);
        const label = isExistDisplay
            ? this.bc.localization
                ? i18next.t(toString(display), {ns: this.bc.localization})
                : toString(display)
            : (parseMemoize(this.bc.displayfield).runer({
                get: (name: string) => {
                    return this.bc.localization
                        ? i18next.t(toString(record[name] || ""), {ns: this.bc.localization})
                        : toString(record[name] || "");
                },
            }) as string) || toString(record[this.bc.displayfield]);

        return label;
    };
}
