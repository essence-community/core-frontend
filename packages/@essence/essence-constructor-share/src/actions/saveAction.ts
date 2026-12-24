/* eslint-disable max-statements */
import {forOwn} from "lodash";
import {ObservableMap, toJS} from "mobx";
import {
    VAR_RECORD_ID,
    VAR_RECORD_MASTER_ID,
    VAR_RECORD_PAGE_OBJECT_ID,
    VAR_RECORD_ROUTE_PAGE_ID,
    loggerRoot,
    VAR_RECORD_CK_MAIN,
    VAR_RECORD_CL_WARNING,
    ACTIONS_MODE_MAP,
    VAR_RECORD_CV_ACTION,
    META_PAGE_OBJECT,
    META_PAGE_ID,
} from "../constants";
import {ProgressModel, snackbarStore} from "../models";
import {
    IBuilderConfig,
    IBuilderMode,
    IPageModel,
    IRecordsModel,
    ILoadRecordsProps,
    IRecord,
    IProgressModel,
} from "../types";
import {isEmpty, i18next, setMask} from "../utils";
import {getMasterObject} from "../utils/getMasterObject";
import {TText} from "../types/SnackbarModel";
import {IForm} from "../Form";
import {request} from "../request";
import {
    RETURN_FORM_DATA,
    RETURN_FORM_DATA_BREAK,
    RETURN_GLOBAL_VALUE,
    VAR_RECORD_JL_EDITING,
    VAR_RECORD_VALUE_ID,
} from "../constants/variables";
import {IGetValue, parseMemoize} from "../utils/parser";

export interface IConfig {
    actionBc: IBuilderConfig;
    action?: IBuilderConfig["actiongate"];
    query?: string;
    [VAR_RECORD_CL_WARNING]?: number;
    bc: IBuilderConfig;
    pageStore: IPageModel;
    recordId: string;
    formData?: FormData;
    noReload?: boolean;
    form?: IForm;
}

interface IAttachGlobalValues {
    globalValues: ObservableMap;
    getglobaltostore?: IBuilderConfig["getglobaltostore"];
    values: IRecord;
    getValue: IGetValue["get"];
}

const logger = loggerRoot.extend("saveAction");

export const filter = (values: IRecord) => {
    const filteredValues: IRecord = {};

    forOwn(values, (value, key) => {
        if (key.indexOf("builderField") === -1 && (typeof value !== "string" || value.indexOf("auto-") === -1)) {
            filteredValues[key] = value;
        }
    });

    return filteredValues;
};

const findReloadAction = (recordsStore: IRecordsModel, bc: IBuilderConfig, actionBc: IBuilderConfig) => {
    const masterId = bc[VAR_RECORD_MASTER_ID];

    if ((bc.reloadmaster || actionBc.reloadmaster) && recordsStore.pageStore && masterId) {
        const masterStore = recordsStore.pageStore.stores.get(masterId);

        if (masterStore && masterStore.reloadStoreAction) {
            return () => masterStore.reloadStoreAction({
                checkParent: true,
            });
        }
    }

    return (props: ILoadRecordsProps) => recordsStore.loadRecordsAction(props);
};

export const attachGlobalValues = ({getValue, globalValues, getglobaltostore, values}: IAttachGlobalValues) => {
    if (getglobaltostore?.length) {
        const newValues = {...values};

        getglobaltostore.forEach(({in: keyIn, out}) => {
            const name = out || keyIn;

            if (typeof newValues[name] === "undefined") {
                if (out) {
                    newValues[name] = parseMemoize(keyIn).runer({get: getValue});
                } else {
                    newValues[name] = toJS(globalValues.get(keyIn));
                }
            }
        });

        return newValues;
    }

    return values;
};

// eslint-disable-next-line max-lines-per-function
export function saveAction(this: IRecordsModel, values: IRecord[] | FormData, mode: IBuilderMode, config: IConfig) {
    const {
        actionBc,
        action = config.actionBc.actiongate,
        [VAR_RECORD_CL_WARNING]: warningStatus = 0,
        query = "Modify",
        bc,
        pageStore,
        recordId = VAR_RECORD_ID,
        form,
        formData,
        noReload,
    } = config;
    let formDataValue = formData || (form?.isExistFile ? form?.valuesFile : undefined);
    const {extraplugingate, getglobaltostore, getmastervalue, timeout} = actionBc;
    const getMasterValue = getmastervalue || bc.getmastervalue;
    const getGlobalToStore = getglobaltostore || bc.getglobaltostore;
    const masterId = bc[VAR_RECORD_MASTER_ID];
    let master = undefined;
    let modeCheck = mode;
    let progressModel: IProgressModel | undefined;
    let filteredValues = null;
    let main = null;

    if (masterId) {
        const masterStore = pageStore.stores.get(masterId);

        main = masterStore
            ? masterStore.selectedRecord?.[masterStore.recordId]
            : pageStore.fieldValueMaster.get(masterId);
        master = getMasterObject(masterId, pageStore, getMasterValue);
    }

    if (formData || values instanceof FormData) {
        if (values instanceof FormData) {
            formDataValue = values;
        }
        progressModel = new ProgressModel({pageStore});
    }
    if (Array.isArray(values)) {
        filteredValues = values.map((item: IRecord) =>
            attachGlobalValues({
                getValue: this.getValue,
                getglobaltostore: getGlobalToStore,
                globalValues: pageStore.globalValues,
                values: filter(item),
            }),
        );
    } else if (!(values instanceof FormData)) {
        filteredValues = attachGlobalValues({
            getValue: this.getValue,
            getglobaltostore: getGlobalToStore,
            globalValues: pageStore.globalValues,
            values: filter(values),
        });
        delete filteredValues[VAR_RECORD_JL_EDITING];
        modeCheck = isEmpty(filteredValues[recordId]) && /^\d+$/u.test(mode) ? "1" : mode;
    }

    setMask(true, bc.noglobalmask, pageStore);

    return request({
        [META_PAGE_ID]: pageStore.pageId,
        [META_PAGE_OBJECT]: bc[VAR_RECORD_PAGE_OBJECT_ID],
        action,
        formData: formDataValue,
        json: {
            data: filteredValues,
            master,
            service: {
                [VAR_RECORD_CK_MAIN]: main,
                [VAR_RECORD_CL_WARNING]: warningStatus,
                [VAR_RECORD_CV_ACTION]: ACTIONS_MODE_MAP[modeCheck] || modeCheck,
                [VAR_RECORD_PAGE_OBJECT_ID]: bc[VAR_RECORD_PAGE_OBJECT_ID],
                [VAR_RECORD_ROUTE_PAGE_ID]: pageStore.pageId,
                [VAR_RECORD_VALUE_ID]: form?.valueKey,
            },
        },
        list: false,
        mode,
        onUploadProgress: progressModel?.changeProgress,
        plugin: extraplugingate || bc.extraplugingate,
        query,
        session: this.applicationStore?.authStore.userInfo.session || "",
        timeout,
    })
        .then(
            (response: any) =>
                new Promise((resolve) => {
                    const check = snackbarStore.checkValidResponseAction(response, {
                        applicationStore: this.applicationStore,
                        form,
                        route: pageStore.route,
                        warnCallBack: (warningText: TText[]) => {
                            setMask(false, bc.noglobalmask, pageStore);

                            pageStore.openQuestionWindow(warningText, (warningStatusNew) => {
                                if (warningStatusNew === 0) {
                                    resolve(false);
                                } else {
                                    saveAction
                                        .call(this, values, mode, {
                                            [VAR_RECORD_CL_WARNING]: warningStatusNew,
                                            action,
                                            actionBc,
                                            bc: config.bc,
                                            form,
                                            formData: config.formData,
                                            pageStore: config.pageStore,
                                            query: config.query,
                                            recordId,
                                        })
                                        .then(resolve);
                                }
                            });
                        },
                    });

                    if (progressModel) {
                        progressModel.changeStatusProgress(check === 1 || check === 2 ? "uploaded" : "errorUpload");
                    }
                    let result = response;

                    if (typeof response === "object") {
                        if (typeof response[RETURN_GLOBAL_VALUE] === "object") {
                            pageStore.updateGlobalValues(response[RETURN_GLOBAL_VALUE]);
                        }
                        if (
                            form &&
                            typeof (response[RETURN_FORM_DATA] || response[RETURN_FORM_DATA_BREAK]) === "object"
                        ) {
                            form.update({
                                ...form.values,
                                ...(response[RETURN_FORM_DATA] || response[RETURN_FORM_DATA_BREAK]),
                            });
                            if (response[RETURN_FORM_DATA_BREAK]) {
                                result = false;
                            }
                        }
                    }
                    if (check === 1 && noReload) {
                        resolve(result);

                        return;
                    } else if (check === 1) {
                        const loadRecordsAction = findReloadAction(this, bc, actionBc);
                        const isAttach =
                            !bc.refreshallrecords &&
                            (mode === "1" || mode === "2" || mode === "4") &&
                            !isEmpty(typeof response === "object" ? response[recordId] : undefined);

                        if (loadRecordsAction) {
                            loadRecordsAction({
                                selectedRecordId: typeof response === "object" ? response[recordId] : undefined,
                                status: isAttach ? "attach" : "save-any",
                            }).then(() => {
                                pageStore.nextStepAction(mode, bc);

                                resolve(result);
                            });

                            return;
                        } else {
                            resolve(result);

                            return;
                        }
                    }

                    if (check === 0) {
                        pageStore.resetStepAction();

                        resolve(false);

                        return;
                    }
                }),
        )
        .catch((error: Error) => {
            logger(i18next.t("static:27a9d844da20453195f59f75185d7c99"), error);
            progressModel?.changeStatusProgress("errorUpload");
            snackbarStore.checkExceptResponse(error, undefined, this.applicationStore);
            pageStore.resetStepAction();

            return false;
        })
        .then((res: boolean) => {
            setMask(false, bc.noglobalmask, pageStore);

            return res;
        });
}
