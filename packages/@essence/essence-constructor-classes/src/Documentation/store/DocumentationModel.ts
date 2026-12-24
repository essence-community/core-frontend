import {StoreBaseModel, RecordsModel} from "@essence-community/constructor-share/models";
import {IStoreBaseModelProps, IRecordsModel} from "@essence-community/constructor-share/types";
import {action, computed} from "mobx";

export class DocumentationModel extends StoreBaseModel {
    declare public recordsStore: IRecordsModel;

    constructor(props: IStoreBaseModelProps) {
        super(props);

        this.recordsStore = new RecordsModel(this.bc, {
            applicationStore: this.pageStore.applicationStore,
            pageStore: this.pageStore,
        });
    }

    @computed
    public get selectedRecord() {
        return this.recordsStore.selectedRecord;
    }
    @action
    public reloadStoreAction = (conf) => this.recordsStore.loadRecordsAction({childReload: conf.childReload});
    @action
    public clearStoreAction = () => this.recordsStore.clearChildsStoresAction();
}
