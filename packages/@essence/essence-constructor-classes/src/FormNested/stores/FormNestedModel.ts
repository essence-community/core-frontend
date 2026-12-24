import {StoreBaseModel, RecordsModel} from "@essence-community/constructor-share/models";
import {IRecordsModel, IStoreBaseModelProps} from "@essence-community/constructor-share/types";
import {action, computed} from "mobx";

export class FormNestedModel extends StoreBaseModel {
    declare recordsStore: IRecordsModel;

    @computed get selectedRecord() {
        return this.recordsStore.selectedRecord;
    }

    constructor(props: IStoreBaseModelProps) {
        super(props);

        this.recordsStore = new RecordsModel(props.bc, {
            applicationStore: props.applicationStore,
            pageStore: props.pageStore,
        });
    }

    @action
    reloadStoreAction = (conf) => this.recordsStore.loadRecordsAction({childReload: conf.childReload});

    @action
    clearStoreAction = () => this.recordsStore.clearChildsStoresAction();
}
