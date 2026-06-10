export class HistoryManager {
  constructor() {
    this.operations = [];   // 所有已提交的操作
    this.undoneOps = [];    // 被撤销的操作ID
    this.onChange = null;    // 回调：操作列表变化时
  }

  getOperations() {
    return this.operations;
  }

  getVisibleOperations() {
    return this.operations.filter(op => !this.undoneOps.includes(op.id));
  }

  addOperation(op) {
    this.operations.push(op);
    // 新操作清除当前用户的 redo 栈
    this.undoneOps = this.undoneOps.filter(id => {
      const undoneOp = this.operations.find(o => o.id === id);
      return undoneOp && undoneOp.userId !== op.userId;
    });
    this.onChange?.();
  }

  undo(userId) {
    // 从后往前找到该用户最近的未撤销操作
    for (let i = this.operations.length - 1; i >= 0; i--) {
      const op = this.operations[i];
      if (op.userId === userId && !this.undoneOps.includes(op.id)) {
        if (op.type === 'clear') {
          // 撤销清屏：恢复被清除的操作
          this.undoneOps.push(op.id);
          if (op.clearedOps) {
            this.undoneOps = this.undoneOps.filter(id => !op.clearedOps.includes(id));
          }
        } else {
          this.undoneOps.push(op.id);
        }
        this.onChange?.();
        return op.id;
      }
    }
    return null;
  }

  redo(userId) {
    // 从前往后找到该用户最早的已撤销操作
    for (let i = 0; i < this.operations.length; i++) {
      const op = this.operations[i];
      if (op.userId === userId && this.undoneOps.includes(op.id)) {
        if (op.type === 'clear') {
          // 重做清屏：重新清除操作
          this.undoneOps = this.undoneOps.filter(id => id !== op.id);
          if (op.clearedOps) {
            this.undoneOps.push(...op.clearedOps);
          }
        } else {
          this.undoneOps = this.undoneOps.filter(id => id !== op.id);
        }
        this.onChange?.();
        return op.id;
      }
    }
    return null;
  }

  applyRemoteUndo(opId) {
    if (!this.undoneOps.includes(opId)) {
      const op = this.operations.find(o => o.id === opId);
      if (op && op.type === 'clear' && op.clearedOps) {
        this.undoneOps.push(opId);
        this.undoneOps = this.undoneOps.filter(id => !op.clearedOps.includes(id));
      } else {
        this.undoneOps.push(opId);
      }
      this.onChange?.();
    }
  }

  applyRemoteRedo(opId) {
    const op = this.operations.find(o => o.id === opId);
    if (op && op.type === 'clear' && op.clearedOps) {
      this.undoneOps = this.undoneOps.filter(id => id !== opId);
      this.undoneOps.push(...op.clearedOps);
    } else {
      this.undoneOps = this.undoneOps.filter(id => id !== opId);
    }
    this.onChange?.();
  }

  // 清屏操作：标记所有当前可见操作为已撤销
  clearAll(userId) {
    const visibleOps = this.getVisibleOperations();
    const clearedIds = visibleOps.map(op => op.id);

    const clearOp = {
      id: 'op_clear_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 6),
      type: 'clear',
      userId,
      clearedOps: clearedIds,
      timestamp: Date.now(),
    };

    // 将所有可见操作标记为撤销
    this.undoneOps.push(...clearedIds);
    this.operations.push(clearOp);
    this.onChange?.();

    return clearOp;
  }

  // 加载远程状态
  loadState(operations, undoneOps) {
    this.operations = operations;
    this.undoneOps = undoneOps || [];
    this.onChange?.();
  }

  getState() {
    return {
      operations: this.operations,
      undoneOps: this.undoneOps,
    };
  }
}
